//! Runs every scenario in `specs/` against the app, through what a person sees and does:
//! pointer, keyboard and screen-reader input in, the accessibility tree and drawn pixels out.

use cucumber::{World, gherkin::Step, given, then, when};
use i_slint_backend_testing::{AccessibleRole, ElementHandle};
use slint::platform::{Key, PointerEventButton, WindowEvent};
use slint::{ComponentHandle, LogicalPosition, LogicalSize, SharedString};
use std::panic::{AssertUnwindSafe, catch_unwind};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Once;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Duration;
use todo_app::AppWindow;

#[derive(Clone, Copy, PartialEq, Debug)]
enum Input {
    Pointer,
    Keyboard,
    ScreenReader,
}

#[derive(World)]
#[world(init = Self::new)]
struct App {
    dir: PathBuf,
    ui: Option<AppWindow>,
    input: Input,
    size: (f32, f32),
    dark: bool,
    offline: bool,
    count: usize,
    outcome: Result<(), String>,
    last: String,
    unavailable: Vec<String>,
    delivered: Option<(String, Result<(), String>)>,
}

impl std::fmt::Debug for App {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "App {{ input: {:?}, count: {}, outcome: {:?} }}", self.input, self.count, self.outcome)
    }
}

static INIT: Once = Once::new();
static RUN: AtomicUsize = AtomicUsize::new(0);

fn role_is(e: &ElementHandle, r: AccessibleRole) -> bool {
    e.accessible_role() == Some(r)
}

fn label(e: &ElementHandle) -> String {
    e.accessible_label().map(|s| s.to_string()).unwrap_or_default()
}

fn centre(e: &ElementHandle) -> LogicalPosition {
    let (p, s) = (e.absolute_position(), e.size());
    LogicalPosition::new(p.x + s.width / 2., p.y + s.height / 2.)
}

fn names(s: &str) -> Vec<String> {
    s.replace(" and ", ", ").split(", ").map(String::from).collect()
}

fn table(step: &Step) -> Vec<Vec<String>> {
    step.table.as_ref().expect("a table").rows.clone()
}

fn column(step: &Step, name: &str) -> Vec<String> {
    let rows = table(step);
    let i = rows[0].iter().position(|h| h == name).expect("column");
    rows[1..].iter().map(|r| r[i].clone()).collect()
}

impl App {
    fn new() -> Self {
        INIT.call_once(|| {
            slint::platform::set_platform(Box::new(i_slint_backend_testing::TestingBackend::new(
                i_slint_backend_testing::TestingBackendOptions {
                    mock_time: true,
                    threading: false,
                    renderer_name: Some("software".into()),
                },
            )))
            .unwrap();
        });
        set_dark(false);
        i_slint_backend_testing::set_motion_preference(i_slint_backend_testing::MotionPreference::NoPreference);
        let dir = std::env::temp_dir()
            .join(format!("todo-specs-{}", std::process::id()))
            .join(RUN.fetch_add(1, Ordering::SeqCst).to_string());
        let _ = std::fs::remove_dir_all(&dir);
        App {
            dir,
            ui: None,
            input: Input::Pointer,
            size: (1366., 768.),
            dark: false,
            offline: false,
            count: 0,
            outcome: Ok(()),
            last: String::new(),
            unavailable: vec![],
            delivered: None,
        }
    }

    fn file(&self) -> PathBuf {
        self.dir.join("tasks.txt")
    }

    // ---- the window ----

    fn open(&mut self) {
        if self.ui.is_none() {
            let ui = todo_app::open(self.file()).expect("the app opens");
            ui.window().set_size(LogicalSize::new(self.size.0, self.size.1));
            ui.show().unwrap();
            ui.window().dispatch_event(WindowEvent::WindowActiveChanged(true));
            self.ui = Some(ui);
            self.settle();
        }
    }

    fn restart(&mut self) {
        if let Some(ui) = self.ui.take() {
            ui.hide().unwrap();
        }
        self.open();
    }

    fn ui(&mut self) -> AppWindow {
        self.open();
        self.ui.as_ref().unwrap().clone_strong()
    }

    fn settle(&mut self) {
        i_slint_backend_testing::mock_elapsed_time(Duration::from_millis(600));
        let _ = self.ui().window().take_snapshot();
    }

    fn event(&mut self, e: WindowEvent) {
        self.ui().window().dispatch_event(e);
    }

    // ---- finding things ----

    fn all(&mut self) -> Vec<ElementHandle> {
        let ui = self.ui();
        i_slint_backend_testing::ElementQuery::from_root(&ui).find_all()
    }

    fn find(&mut self, role: AccessibleRole, name: &str) -> Option<ElementHandle> {
        self.all().into_iter().find(|e| role_is(e, role) && label(e) == name)
    }

    fn get(&mut self, role: AccessibleRole, name: &str) -> ElementHandle {
        self.find(role, name).unwrap_or_else(|| panic!("no {role:?} \"{name}\" is shown"))
    }

    fn inside(scope: &ElementHandle, role: AccessibleRole) -> Vec<ElementHandle> {
        scope.query_descendants().match_accessible_role(role).find_all()
    }

    fn cards(&mut self) -> Vec<ElementHandle> {
        self.all().into_iter().filter(|e| role_is(e, AccessibleRole::Checkbox)).collect()
    }

    fn titles(&mut self) -> Vec<String> {
        self.cards().iter().map(label).collect()
    }

    fn card(&mut self, title: &str) -> ElementHandle {
        self.get(AccessibleRole::Checkbox, title)
    }

    fn entries(&mut self) -> Vec<ElementHandle> {
        let lists = self.get(AccessibleRole::List, "Lists");
        Self::inside(&lists, AccessibleRole::ListItem)
    }

    fn entry(&mut self, name: &str) -> ElementHandle {
        self.entries().into_iter().find(|e| label(e) == name).unwrap_or_else(|| panic!("no list \"{name}\""))
    }

    fn list_names(&mut self) -> Vec<String> {
        self.entries().iter().map(label).collect()
    }

    fn current(&mut self) -> String {
        let selected: Vec<_> = self.entries().into_iter().filter(|e| e.accessible_item_selected() == Some(true)).collect();
        assert_eq!(selected.len(), 1, "exactly one list should be the one I am viewing");
        label(&selected[0])
    }

    fn board_shown(&mut self) -> bool {
        self.get(AccessibleRole::Tab, "Board").accessible_item_selected() == Some(true)
    }

    fn columns(&mut self) -> Vec<ElementHandle> {
        self.all()
            .into_iter()
            .filter(|e| role_is(e, AccessibleRole::List) && !["Lists", "Tasks", "Move to"].contains(&label(e).as_str()))
            .collect()
    }

    fn column_cards(e: &ElementHandle) -> Vec<String> {
        Self::inside(e, AccessibleRole::ListItem).iter().map(label).collect()
    }

    fn focused_in(&mut self, e: &ElementHandle) -> bool {
        let ui = self.ui();
        let inner = i_slint_core::window::WindowInner::from_pub(ui.window());
        let Some(item) = inner.focus_item.borrow().upgrade() else { return false };
        let g = item.geometry();
        let p = item.map_to_window(i_slint_core::lengths::LogicalPoint::new(0., 0.));
        let (c, ep, es) = ((p.x + g.width() / 2., p.y + g.height() / 2.), e.absolute_position(), e.size());
        c.0 >= ep.x && c.0 <= ep.x + es.width && c.1 >= ep.y && c.1 <= ep.y + es.height
    }

    // ---- looking without changing anything I would notice ----

    fn show_board(&mut self, on: bool) {
        if self.board_shown() != on {
            self.get(AccessibleRole::Tab, if on { "Board" } else { "List" }).invoke_accessible_default_action();
            self.settle();
        }
    }

    fn look_at_list(&mut self, name: &str) {
        if self.current() != name {
            self.entry(name).invoke_accessible_default_action();
            self.settle();
        }
    }

    /// Runs `f` on the given list and view, then puts back the list and view I had.
    fn peek<R>(&mut self, list: Option<&str>, board: bool, f: impl FnOnce(&mut Self) -> R) -> R {
        let (was_list, was_board) = (self.current(), self.board_shown());
        if let Some(l) = list {
            self.look_at_list(l);
        }
        self.show_board(board);
        let r = f(self);
        self.show_board(was_board);
        self.look_at_list(&was_list);
        r
    }

    fn all_titles(&mut self, list: Option<&str>) -> Vec<String> {
        let filter = self.selected_filter();
        if filter != "All" {
            self.get(AccessibleRole::Tab, "All").invoke_accessible_default_action();
            self.settle();
        }
        let t = self.peek(list, false, |a| a.titles());
        if filter != "All" {
            self.get(AccessibleRole::Tab, &filter).invoke_accessible_default_action();
            self.settle();
        }
        t
    }

    fn selected_filter(&mut self) -> String {
        self.peek(None, false, |a| {
            ["All", "Active", "Completed"]
                .into_iter()
                .find(|f| a.get(AccessibleRole::Tab, f).accessible_item_selected() == Some(true))
                .expect("a filter is selected")
                .to_string()
        })
    }

    fn statuses(&mut self) -> Vec<String> {
        self.peek(None, true, |a| a.columns().iter().map(label).collect())
    }

    fn status_of(&mut self, title: &str, list: Option<&str>) -> String {
        self.peek(list, true, |a| {
            let cols = a.columns();
            let found: Vec<_> = cols.iter().filter(|c| Self::column_cards(c).contains(&title.to_string())).collect();
            assert_eq!(found.len(), 1, "\"{title}\" should be in exactly one column");
            label(found[0])
        })
    }

    fn completed(&mut self, title: &str) -> bool {
        let filter = self.selected_filter();
        if filter != "All" {
            self.get(AccessibleRole::Tab, "All").invoke_accessible_default_action();
            self.settle();
        }
        let c = self.peek(None, false, |a| a.card(title).accessible_checked() == Some(true));
        if filter != "All" {
            self.get(AccessibleRole::Tab, &filter).invoke_accessible_default_action();
            self.settle();
        }
        c
    }

    /// Everything I can see of my tasks, lists, statuses and filter, as text.
    fn everything(&mut self) -> String {
        let mut out = format!("filter {}\nviewing {}\nstatuses {:?}\n", self.selected_filter(), self.current(), self.statuses());
        for l in self.list_names() {
            let cols = self.peek(Some(&l), true, |a| {
                a.columns().iter().map(|c| format!("{}: {:?}", label(c), Self::column_cards(c))).collect::<Vec<_>>()
            });
            out += &format!("{l}: {:?} {cols:?}\n", self.all_titles(Some(&l)));
        }
        out
    }

    // ---- doing things, one interaction at a time ----

    fn tick(&mut self) {
        self.count += 1;
    }

    fn click_at(&mut self, p: LogicalPosition) {
        // A real pointer arrives from somewhere else, so whatever is under it now gets the click.
        self.event(WindowEvent::PointerMoved { position: LogicalPosition::new(p.x - 1., p.y) });
        self.event(WindowEvent::PointerMoved { position: p });
        self.event(WindowEvent::PointerPressed { position: p, button: PointerEventButton::Left });
        // A real click is held past a scrolling area's 100ms press delay.
        i_slint_backend_testing::mock_elapsed_time(Duration::from_millis(120));
        self.event(WindowEvent::PointerReleased { position: p, button: PointerEventButton::Left });
    }

    fn click(&mut self, e: &ElementHandle) {
        self.tick();
        self.click_at(centre(e));
        self.settle();
    }

    fn double_click(&mut self, e: &ElementHandle) {
        // ponytail: a double-click counts as one interaction, as the design's flows assume.
        self.tick();
        let p = centre(e);
        self.click_at(p);
        self.click_at(p);
        self.settle();
    }

    fn hover(&mut self, e: &ElementHandle) {
        self.event(WindowEvent::PointerMoved { position: centre(e) });
        self.settle();
    }

    fn drag(&mut self, from: LogicalPosition, to: LogicalPosition) {
        self.tick();
        let b = PointerEventButton::Left;
        self.event(WindowEvent::PointerMoved { position: from });
        self.event(WindowEvent::PointerPressed { position: from, button: b });
        for i in 1..=10 {
            let t = i as f32 / 10.;
            i_slint_backend_testing::mock_elapsed_time(Duration::from_millis(16));
            let p = LogicalPosition::new(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
            self.event(WindowEvent::PointerMoved { position: p });
        }
        self.event(WindowEvent::PointerReleased { position: to, button: b });
        self.settle();
    }

    fn raw_key(&mut self, k: SharedString) {
        self.event(WindowEvent::KeyPressed { text: k.clone() });
        self.event(WindowEvent::KeyReleased { text: k });
    }

    fn key(&mut self, k: impl Into<SharedString>) {
        self.tick();
        self.raw_key(k.into());
        self.settle();
    }

    fn ctrl(&mut self, k: impl Into<SharedString>) {
        self.tick();
        self.event(WindowEvent::KeyPressed { text: Key::Control.into() });
        self.raw_key(k.into());
        self.event(WindowEvent::KeyReleased { text: Key::Control.into() });
        self.settle();
    }

    /// Typing text, with or without confirming it with Enter, is one interaction.
    fn type_text(&mut self, text: &str, enter: bool) {
        self.tick();
        if text.is_empty() {
            self.raw_key(Key::Backspace.into());
        }
        for c in text.chars() {
            self.raw_key(c.to_string().into());
        }
        if enter {
            self.raw_key(Key::Return.into());
        }
        self.settle();
    }

    /// Moves keyboard focus to `e` with Tab. Moving around doesn't count as an interaction.
    fn tab_to(&mut self, e: &ElementHandle) {
        for _ in 0..400 {
            if self.focused_in(e) {
                return;
            }
            self.raw_key(Key::Tab.into());
            self.settle();
        }
        panic!("Tab never reaches \"{}\"", label(e));
    }

    /// Presses a button, a filter or a tab the way my input method does.
    fn press(&mut self, e: &ElementHandle) {
        match self.input {
            Input::Pointer => self.click(e),
            Input::Keyboard => {
                self.tab_to(e);
                self.key(" ");
            }
            Input::ScreenReader => {
                assert!(!label(e).is_empty(), "a screen reader can't name this control");
                self.tick();
                e.invoke_accessible_default_action();
                self.settle();
            }
        }
    }

    fn press_button(&mut self, name: &str) {
        let b = self.get(AccessibleRole::Button, name);
        self.press(&b);
    }

    fn focus_card(&mut self, title: &str) -> ElementHandle {
        let c = self.card(title);
        if self.input == Input::Pointer {
            self.hover(&c);
        } else {
            self.tab_to(&c);
        }
        c
    }

    // ---- the actions ----

    fn add_task(&mut self, title: &str) {
        self.show_board(false);
        let field = self.get(AccessibleRole::TextInput, "Add a task");
        if !self.focused_in(&field) {
            match self.input {
                Input::Pointer => self.click(&field),
                _ => self.tab_to(&field),
            }
        }
        self.type_text(title, true);
    }

    fn toggle(&mut self, title: &str) {
        self.show_board(false);
        let c = self.card(title);
        match self.input {
            Input::Pointer => {
                // The complete control sits at the left of the card.
                let (p, s) = (c.absolute_position(), c.size());
                self.tick();
                self.click_at(LogicalPosition::new(p.x + 26., p.y + s.height / 2.));
                self.settle();
            }
            Input::Keyboard => {
                self.tab_to(&c);
                self.key(" ");
            }
            Input::ScreenReader => {
                self.tick();
                c.invoke_accessible_default_action();
                self.settle();
            }
        }
    }

    fn edit_title(&mut self, title: &str, to: &str, enter: bool) {
        self.show_board(false);
        let c = self.card(title);
        if self.input == Input::Pointer {
            self.double_click(&c);
        } else {
            self.tab_to(&c);
            self.key(Key::F2);
        }
        self.get(AccessibleRole::TextInput, &format!("Change {title}"));
        // The field opens with the old title selected, so typing replaces it.
        self.type_text(to, enter);
    }

    fn start_change(&mut self, title: &str, to: &str) {
        self.edit_title(title, to, false);
    }

    fn change(&mut self, title: &str, to: &str) {
        self.edit_title(title, to, true);
    }

    fn delete_task(&mut self, title: &str) {
        self.show_board(false);
        self.focus_card(title);
        match self.input {
            Input::Keyboard => self.key(Key::Delete),
            _ => self.press_button(&format!("Delete {title}")),
        }
    }

    fn move_to_list(&mut self, title: &str, list: &str) {
        self.show_board(false);
        self.focus_card(title);
        self.press_button(&format!("Move {title}"));
        self.press_button(&format!("Move to {list}"));
    }

    fn reorder(&mut self, title: &str, to: usize) {
        self.show_board(false);
        let from = self.titles().iter().position(|t| t == title).expect("the task is shown");
        if self.input == Input::Pointer {
            let (a, b) = (self.card(title), self.cards()[to].clone());
            let (pa, pb) = (centre(&a), centre(&b));
            self.drag(pa, pb);
        } else {
            self.focus_card(title);
            for _ in 0..from.abs_diff(to) {
                self.ctrl(if to < from { Key::UpArrow } else { Key::DownArrow });
            }
        }
    }

    fn filter(&mut self, name: &str) {
        self.show_board(false);
        let t = self.get(AccessibleRole::Tab, name);
        self.press(&t);
    }

    fn switch_board(&mut self, on: bool) {
        if self.board_shown() == on {
            return;
        }
        if self.input == Input::Pointer {
            let t = self.get(AccessibleRole::Tab, if on { "Board" } else { "List" });
            self.press(&t);
        } else {
            self.ctrl("b");
        }
    }

    fn set_status(&mut self, title: &str, status: &str) {
        self.switch_board(true);
        let names: Vec<String> = self.columns().iter().map(label).collect();
        let from = self.columns().iter().position(|c| Self::column_cards(c).contains(&title.to_string())).expect("card");
        let to = names.iter().position(|n| n == status).unwrap_or_else(|| panic!("no status \"{status}\""));
        let card = self.columns()[from].query_descendants().match_accessible_label(title).find_first().unwrap();
        if self.input == Input::Pointer {
            let target = self.columns()[to].clone();
            let (a, b) = (centre(&card), LogicalPosition::new(centre(&target).x, centre(&card).y));
            self.drag(a, b);
        } else {
            self.tab_to(&card);
            for _ in 0..from.abs_diff(to) {
                self.ctrl(if to < from { Key::LeftArrow } else { Key::RightArrow });
            }
        }
    }

    fn move_status(&mut self, name: &str, to: usize) {
        self.switch_board(true);
        let from = self.statuses().iter().position(|s| s == name).expect("status");
        let header = self.get(AccessibleRole::Button, &format!("Move the status {name}"));
        if self.input == Input::Pointer {
            let target = self.columns()[to].clone();
            let (a, b) = (centre(&header), LogicalPosition::new(centre(&target).x, centre(&header).y));
            self.drag(a, b);
        } else {
            self.tab_to(&header);
            for _ in 0..from.abs_diff(to) {
                self.ctrl(if to < from { Key::LeftArrow } else { Key::RightArrow });
            }
        }
    }

    fn add_status(&mut self, name: &str) {
        self.switch_board(true);
        self.press_button("Add a status");
        self.type_text(name, true);
    }

    fn complete_all(&mut self) {
        self.show_board(false);
        let b = self.find(AccessibleRole::Button, "Complete all").or_else(|| self.find(AccessibleRole::Button, "Reopen all"));
        self.press(&b.expect("Complete all is shown"));
    }

    fn view_list(&mut self, name: &str) {
        let e = self.entry(name);
        match self.input {
            Input::Pointer => self.click(&e),
            Input::Keyboard => {
                self.tab_to(&e);
                self.key(" ");
            }
            Input::ScreenReader => self.press(&e),
        }
    }

    fn add_list(&mut self, name: &str) {
        self.press_button("Add a list");
        self.type_text(name, true);
    }

    fn start_rename(&mut self, list: &str, to: &str) {
        self.edit_name(list, to, false);
    }

    fn rename(&mut self, list: &str, to: &str) {
        self.edit_name(list, to, true);
    }

    fn edit_name(&mut self, list: &str, to: &str, enter: bool) {
        let e = self.entry(list);
        if self.input == Input::Pointer {
            self.double_click(&e);
        } else {
            self.tab_to(&e);
            self.key(Key::F2);
        }
        self.get(AccessibleRole::TextInput, &format!("Change the name of {list}"));
        self.type_text(to, enter);
    }

    fn start_delete_list(&mut self, list: &str) {
        let e = self.entry(list);
        match self.input {
            Input::Pointer => self.hover(&e),
            _ => self.tab_to(&e),
        }
        if self.input == Input::Keyboard {
            self.key(Key::Delete);
        } else {
            let lists = self.get(AccessibleRole::List, "Lists");
            let b = lists.query_descendants().match_accessible_label(format!("Delete {list}")).find_first();
            self.press(&b.unwrap_or_else(|| panic!("Delete is not shown on \"{list}\"")));
        }
        assert!(
            self.find(AccessibleRole::Text, &format!("Delete {list} and its tasks?")).is_some(),
            "I should be asked to confirm"
        );
    }

    fn confirm_delete(&mut self, yes: bool) {
        match self.input {
            Input::Keyboard => self.key(if yes { Key::Return } else { Key::Escape }),
            _ => self.press_button(if yes { "Delete" } else { "Cancel" }),
        }
    }

    fn cancel(&mut self) {
        self.key(Key::Escape);
    }

    // ---- getting into a state ----

    fn ensure_list(&mut self, name: &str) {
        if !self.list_names().contains(&name.to_string()) {
            self.add_list(name);
        }
    }

    fn ensure_status(&mut self, name: &str) {
        if !self.statuses().contains(&name.to_string()) {
            let was = self.board_shown();
            self.add_status(name);
            self.switch_board(was);
        }
    }

    /// Adds a task with a status or state to the given list, and comes back to where I was.
    fn seed(&mut self, list: Option<&str>, title: &str, status: &str) {
        let (was, board) = (self.current(), self.board_shown());
        if let Some(l) = list {
            self.ensure_list(l);
            if self.current() != l {
                self.view_list(l);
            }
        }
        self.add_task(title);
        match status {
            "Inbox" | "active" => {}
            "Done" | "completed" => self.toggle(title),
            s => {
                self.ensure_status(s);
                self.set_status(title, s);
            }
        }
        self.switch_board(board);
        if self.current() != was {
            self.view_list(&was);
        }
    }

    fn seed_table(&mut self, list: Option<&str>, step: &Step) {
        let rows = table(step);
        let (t, s) = (rows[0].iter().position(|h| h == "title").unwrap(), rows[0].iter().position(|h| h == "state" || h == "status"));
        for r in &rows[1..] {
            self.seed(list, &r[t], s.map_or("Inbox", |s| r[s].as_str()));
        }
    }

    fn set_statuses(&mut self, want: &[String]) {
        for s in want {
            self.ensure_status(s);
        }
        for (i, s) in want.iter().enumerate() {
            if self.statuses()[i] != *s {
                self.move_status(s, i);
            }
        }
        self.switch_board(false);
        assert_eq!(&self.statuses(), want);
    }

    // ---- the generic actions used by the capability and product scenarios ----

    fn prepare(&mut self, action: &str) {
        self.open();
        let tasks = self.titles();
        let some = |a: &mut Self| {
            if tasks.is_empty() {
                a.seed(None, "Buy milk", "active");
                a.seed(None, "Walk the dog", "active");
            }
        };
        match action {
            "add a task" | "add a list" | "change the name of a list" | "filter by \"Active\"" => self.switch_board(false),
            "switch to the board" => self.switch_board(false),
            "complete a task" | "change a task's title" | "delete a task" | "move a task to another position"
            | "complete every task" => {
                some(self);
                self.switch_board(false);
            }
            "reopen a task" | "clear completed tasks" => {
                some(self);
                if !self.cards().iter().any(|c| c.accessible_checked() == Some(true)) {
                    let t = self.titles()[0].clone();
                    self.toggle(&t);
                }
                self.switch_board(false);
            }
            "move a task to another list" | "delete a list" => {
                some(self);
                self.ensure_list("Shopping");
                self.switch_board(false);
            }
            "change a task's status" | "add a status" | "move a status" => {
                some(self);
                self.switch_board(true);
            }
            other => panic!("unknown action \"{other}\""),
        }
        self.count = 0;
    }

    /// Does the action from where `prepare` left me, then checks that its update is shown.
    fn act(&mut self, action: &str) -> Result<(), String> {
        self.count = 0;
        let check = |ok: bool, what: &str| if ok { Ok(()) } else { Err(format!("{what} was not shown")) };
        match action {
            "add a task" => {
                self.add_task("Call mum");
                let ok = self.titles().last().map(String::as_str) == Some("Call mum");
                check(ok, "the new task")
            }
            "complete a task" => {
                let t = self.cards().into_iter().find(|c| c.accessible_checked() != Some(true)).map(|c| label(&c)).expect("an active task");
                self.toggle(&t);
                check(self.card(&t).accessible_checked() == Some(true), "the completed task")
            }
            "reopen a task" => {
                let t = self.cards().into_iter().find(|c| c.accessible_checked() == Some(true)).map(|c| label(&c)).expect("a completed task");
                self.toggle(&t);
                check(self.card(&t).accessible_checked() == Some(false), "the reopened task")
            }
            "change a task's title" => {
                let t = self.titles()[0].clone();
                let new = format!("{t} today");
                self.change(&t, &new);
                check(self.titles()[0] == new, "the changed title")
            }
            "filter by \"Active\"" => {
                self.filter("Active");
                let ok = self.get(AccessibleRole::Tab, "Active").accessible_item_selected() == Some(true)
                    && self.cards().iter().all(|c| c.accessible_checked() == Some(false));
                check(ok, "the Active filter")
            }
            "switch to the board" => {
                self.switch_board(true);
                check(self.board_shown() && !self.columns().is_empty(), "the board")
            }
            "delete a task" => {
                let t = self.titles()[0].clone();
                self.delete_task(&t);
                check(!self.titles().contains(&t), "the deletion")
            }
            "move a task to another list" => {
                let t = self.titles()[0].clone();
                let here = self.current();
                let other = self.list_names().into_iter().find(|l| *l != here).expect("another list");
                self.move_to_list(&t, &other);
                let gone = !self.titles().contains(&t);
                check(gone && self.all_titles(Some(&other)).contains(&t), "the moved task")
            }
            "move a task to another position" => {
                let t = self.titles().last().unwrap().clone();
                self.reorder(&t, 0);
                check(self.titles()[0] == t, "the new order")
            }
            "clear completed tasks" => {
                self.press_button("Clear completed");
                check(self.cards().iter().all(|c| c.accessible_checked() == Some(false)), "the cleared list")
            }
            "complete every task" => {
                self.complete_all();
                check(self.cards().iter().all(|c| c.accessible_checked() == Some(true)), "every completed task")
            }
            "add a list" => {
                self.add_list("Work");
                check(self.list_names().last().map(String::as_str) == Some("Work"), "the new list")
            }
            "change the name of a list" => {
                let l = self.current();
                self.rename(&l, "Home");
                check(self.current() == "Home", "the new name")
            }
            "delete a list" => {
                let here = self.current();
                let other = self.list_names().into_iter().find(|l| *l != here).expect("another list");
                self.start_delete_list(&other);
                self.confirm_delete(true);
                check(!self.list_names().contains(&other), "the deleted list")
            }
            "change a task's status" => {
                let col = self.columns().into_iter().find(|c| !Self::column_cards(c).is_empty()).expect("a card");
                let (t, from) = (Self::column_cards(&col)[0].clone(), label(&col));
                let names: Vec<String> = self.columns().iter().map(label).collect();
                let to = names.iter().find(|n| **n != from).unwrap().clone();
                self.set_status(&t, &to);
                let now = self.columns().into_iter().find(|c| label(c) == to).unwrap();
                check(Self::column_cards(&now).contains(&t), "the card in its new column")
            }
            "add a status" => {
                self.add_status("Waiting");
                check(self.columns().iter().any(|c| label(c) == "Waiting"), "the new column")
            }
            "move a status" => {
                self.move_status("In progress", 0);
                check(self.columns().first().map(label).as_deref() == Some("In progress"), "the moved column")
            }
            other => panic!("unknown action \"{other}\""),
        }
    }

    fn perform(&mut self, action: &str) {
        self.prepare(action);
        self.outcome = self.act(action);
    }

    /// Organising my tasks for the day: adding, changing, completing, reopening, moving and
    /// deleting tasks and changing their status, plus every other action the app offers.
    fn organise_day(&mut self) {
        let day: &[(&str, &dyn Fn(&mut Self))] = &[
            ("add a task", &|a| ["Buy milk", "Walk the dog", "Pay rent", "Call mum"].iter().for_each(|t| a.add_task(t))),
            ("change a task's title", &|a| a.change("Walk the dog", "Walk the cat")),
            ("complete a task", &|a| a.toggle("Buy milk")),
            ("reopen a task", &|a| a.toggle("Buy milk")),
            ("move a task to another position", &|a| a.reorder("Pay rent", 0)),
            ("add a list", &|a| a.add_list("Shopping")),
            ("move a task to another list", &|a| a.move_to_list("Buy milk", "Shopping")),
            ("view another list", &|a| a.view_list("Shopping")),
            ("view another list", &|a| a.view_list("My list")),
            ("delete a task", &|a| a.delete_task("Call mum")),
            ("filter by \"Active\"", &|a| a.filter("Active")),
            ("filter by \"All\"", &|a| a.filter("All")),
            ("switch to the board", &|a| a.switch_board(true)),
            ("change a task's status", &|a| a.set_status("Walk the cat", "In progress")),
            ("add a status", &|a| a.add_status("Waiting")),
            ("move a status", &|a| a.move_status("Waiting", 0)),
            ("switch to my task list", &|a| a.switch_board(false)),
            ("complete a task", &|a| a.toggle("Pay rent")),
            ("clear completed tasks", &|a| a.press_button("Clear completed")),
            ("complete every task", &|a| a.complete_all()),
            ("change the name of a list", &|a| a.rename("My list", "Home")),
            ("delete a list", &|a| {
                a.start_delete_list("Shopping");
                a.confirm_delete(true);
            }),
        ];
        self.open();
        let expected = [
            ("Home", vec!["Walk the cat"]),
        ];
        for (name, step) in day {
            if let Err(e) = catch_unwind(AssertUnwindSafe(|| step(self))) {
                let why = e.downcast_ref::<String>().cloned().or_else(|| e.downcast_ref::<&str>().map(|s| s.to_string()));
                self.unavailable.push(format!("{name}: {}", why.unwrap_or_default()));
                return;
            }
        }
        for (list, tasks) in expected {
            if self.list_names() != [list] || self.all_titles(Some(list)) != tasks {
                let (l, t) = (self.list_names(), self.all_titles(None));
                self.unavailable.push(format!("the day ended with {l:?} and {t:?}"));
            }
        }
    }

    // ---- the world outside the window ----

    fn sockets(&self) -> usize {
        let pid = std::process::id();
        let out = if cfg!(windows) {
            Command::new("powershell")
                .args(["-NoProfile", "-Command"])
                .arg(format!(
                    "@(Get-NetTCPConnection -OwningProcess {pid} -EA 0).Count + @(Get-NetUDPEndpoint -OwningProcess {pid} -EA 0).Count"
                ))
                .output()
        } else {
            Command::new("sh").arg("-c").arg(format!("lsof -a -i -p {pid} -t | wc -l")).output()
        }
        .expect("the network can be inspected");
        String::from_utf8_lossy(&out.stdout).trim().parse().expect("a socket count")
    }

    fn assert_offline(&self) {
        if self.offline {
            assert_eq!(self.sockets(), 0, "the app used the network");
        }
    }

    fn appearance(&mut self) -> &'static str {
        let shot = self.ui().window().take_snapshot().unwrap();
        let (w, h) = (shot.width() as usize, shot.height() as usize);
        let p = shot.as_slice()[(h - 4) * w + (w - 4)];
        let lum = (p.r as u32 + p.g as u32 + p.b as u32) / 3;
        if lum > 200 { "light" } else if lum < 60 { "dark" } else { "neither" }
    }
}

fn set_dark(dark: bool) {
    use i_slint_core::items::ColorScheme;
    let _ = i_slint_core::context::with_existing_context(|ctx| {
        ctx.set_color_scheme(if dark { ColorScheme::Dark } else { ColorScheme::Light })
    });
}

fn cargo(dir: &Path, args: &[&str]) -> std::process::Output {
    Command::new("cargo").args(args).current_dir(dir).output().expect("cargo runs")
}

fn copy_dir(from: &Path, to: &Path) {
    std::fs::create_dir_all(to).unwrap();
    for e in std::fs::read_dir(from).unwrap() {
        let e = e.unwrap();
        if e.file_name() == "target" {
            continue;
        }
        if e.file_type().unwrap().is_dir() {
            copy_dir(&e.path(), &to.join(e.file_name()));
        } else {
            std::fs::copy(e.path(), to.join(e.file_name())).unwrap();
        }
    }
}

// ===================== Given =====================

#[given("my task list is empty")]
fn empty(a: &mut App) {
    a.open();
    assert!(a.titles().is_empty());
}

#[given(regex = r"^my task list contains(?:, in order)?:$")]
fn contains_table(a: &mut App, step: &Step) {
    a.open();
    a.seed_table(None, step);
}

#[given(regex = r#"^my "([^"]*)" list contains, in order:$"#)]
fn list_contains_table(a: &mut App, list: String, step: &Step) {
    a.open();
    a.seed_table(Some(&list), step);
}

#[given(regex = r#"^my task list contains a task "([^"]*)"$"#)]
fn contains_task(a: &mut App, title: String) {
    a.open();
    a.seed(None, &title, "active");
}

#[given(regex = r#"^my task list contains an? (active|completed) task "([^"]*)"$"#)]
fn contains_state(a: &mut App, state: String, title: String) {
    a.open();
    a.seed(None, &title, &state);
}

#[given(regex = r#"^my "([^"]*)" list contains an? (active|completed) task "([^"]*)"$"#)]
fn list_contains_state(a: &mut App, list: String, state: String, title: String) {
    a.open();
    a.seed(Some(&list), &title, &state);
}

#[given(regex = r#"^my "([^"]*)" list contains a task "([^"]*)"$"#)]
fn list_contains_task(a: &mut App, list: String, title: String) {
    a.open();
    a.seed(Some(&list), &title, "Inbox");
}

#[given(regex = r#"^my "([^"]*)" list contains a task "([^"]*)" with the status "([^"]*)"$"#)]
fn list_contains_status(a: &mut App, list: String, title: String, status: String) {
    a.open();
    a.seed(Some(&list), &title, &status);
}

#[given(regex = r#"^"([^"]*)" has the status "([^"]*)"$"#)]
fn has_status(a: &mut App, title: String, status: String) {
    a.open();
    a.seed(None, &title, &status);
}

#[given(regex = r"^my task list has (\d+) active tasks(?: and (\d+) completed tasks)?$")]
fn has_counts(a: &mut App, active: usize, completed: String) {
    a.open();
    for i in 0..active {
        a.seed(None, &format!("Active task {}", i + 1), "active");
    }
    for i in 0..completed.parse().unwrap_or(0) {
        a.seed(None, &format!("Completed task {}", i + 1), "completed");
    }
}

#[given(regex = r#"^I am filtering by "([^"]*)"$"#)]
fn filtering(a: &mut App, f: String) {
    a.open();
    a.filter(&f);
}

#[given(regex = r#"^I am viewing my "([^"]*)" list$"#)]
fn viewing(a: &mut App, list: String) {
    a.open();
    a.ensure_list(&list);
    if a.current() != list {
        a.view_list(&list);
    }
    assert_eq!(a.current(), list, "{:?}", a.list_names());
}

#[given(regex = r#"^I am viewing the board for my "([^"]*)" list$"#)]
fn viewing_board(a: &mut App, list: String) {
    viewing(a, list);
    a.switch_board(true);
}

#[given(regex = r"^my lists are, in order:$")]
fn lists_table(a: &mut App, step: &Step) {
    a.open();
    for l in column(step, "list") {
        a.ensure_list(&l);
    }
    assert_eq!(a.list_names(), column(step, "list"));
}

#[given("my lists are My list and Shopping")]
fn lists_two(a: &mut App) {
    a.open();
    a.ensure_list("Shopping");
    assert_eq!(a.list_names(), ["My list", "Shopping"]);
}

#[given(regex = r#"^I have added a list "([^"]*)"$"#)]
fn added_list(a: &mut App, name: String) {
    a.open();
    a.add_list(&name);
}

#[given(regex = r#"^I have deleted my "([^"]*)" list$"#)]
fn deleted_list(a: &mut App, name: String) {
    a.open();
    a.start_delete_list(&name);
    a.confirm_delete(true);
}

#[given(regex = r"^my statuses are, in order:$")]
fn statuses_table(a: &mut App, step: &Step) {
    a.open();
    a.set_statuses(&column(step, "status"));
}

#[given(regex = r"^my statuses are ([^,].*)$")]
fn statuses_are(a: &mut App, list: String) {
    a.open();
    a.set_statuses(&names(&list));
}

#[given(regex = r"^I have (?:never used the app|just installed the app)$")]
fn never_used(a: &mut App) {
    assert!(Path::new(env!("CARGO_BIN_EXE_todo-app")).exists(), "the app is built");
    assert!(!a.file().exists());
}

#[given("the app is installed")]
fn installed(a: &mut App) {
    never_used(a);
}

#[given("the app is installed on Windows")]
fn installed_on_windows(a: &mut App) {
    assert!(cfg!(windows), "this run is not on Windows");
    never_used(a);
}

#[given(regex = r#"^I have added a task "([^"]*)"$"#)]
fn have_added(a: &mut App, title: String) {
    a.add_task(&title);
}

#[given(regex = r#"^I have completed "([^"]*)"$"#)]
fn have_completed(a: &mut App, title: String) {
    a.toggle(&title);
}

#[given(regex = r#"^I have changed "([^"]*)" to "([^"]*)"$"#)]
fn have_changed(a: &mut App, title: String, to: String) {
    a.change(&title, &to);
}

#[given(regex = r#"^I have deleted "([^"]*)"$"#)]
fn have_deleted(a: &mut App, title: String) {
    a.delete_task(&title);
}

#[given(regex = r#"^I have changed the name of my "([^"]*)" list to "([^"]*)"$"#)]
fn have_renamed(a: &mut App, list: String, to: String) {
    a.rename(&list, &to);
}

#[given("I have captured a task in a list")]
fn captured(a: &mut App) {
    a.open();
    a.add_task("Buy milk");
}

#[given(regex = r"^I have (?:no|a poor) network connection$")]
fn no_network(a: &mut App) {
    // The app must never need the network, so it must never open a connection at all:
    // then no connection, or any poor one, cannot change what it does.
    a.offline = true;
    assert_eq!(a.sockets(), 0, "something already holds a network connection");
}

#[given(regex = r"^I am where I (.+)$")]
fn where_i(a: &mut App, action: String) {
    a.prepare(&action);
}

#[given(regex = r"^I can only use (a keyboard|a pointer|a screen reader)$")]
fn only_use(a: &mut App, input: String) {
    a.input = match input.as_str() {
        "a keyboard" => Input::Keyboard,
        "a pointer" => Input::Pointer,
        _ => Input::ScreenReader,
    };
}

#[given(regex = r"^the app window is (\d+) × (\d+) pixels$")]
fn window_size(a: &mut App, w: f32, h: f32) {
    a.size = (w, h);
}

#[given(regex = r"^my computer uses (light|dark) appearance$")]
fn computer_uses(a: &mut App, look: String) {
    a.dark = look == "dark";
    set_dark(a.dark);
}

#[given("the app is open in light appearance")]
fn open_light(a: &mut App) {
    set_dark(false);
    a.open();
    assert_eq!(a.appearance(), "light");
}

#[given("animation is turned off on my computer")]
fn no_animation(_: &mut App) {
    i_slint_backend_testing::set_motion_preference(i_slint_backend_testing::MotionPreference::Reduced);
}

#[given("hardware graphics acceleration is turned off on my computer")]
fn no_gpu(a: &mut App) {
    // The window is drawn by the processor alone; there is no graphics card in this harness.
    a.open();
    assert!(a.ui().window().take_snapshot().is_ok());
}

#[given("a clean copy of the source")]
fn clean_copy(a: &mut App) {
    let app = Path::new(env!("CARGO_MANIFEST_DIR"));
    let root = a.dir.join("checkout");
    copy_dir(app, &root.join("app"));
    copy_dir(&app.join("../tests"), &root.join("tests"));
    a.last = root.to_string_lossy().into();
}

// ===================== When =====================

#[when(regex = r#"^I add a task "([^"]*)"$"#)]
fn add(a: &mut App, title: String) {
    a.open();
    a.add_task(&title);
    a.last = title;
}

#[when(regex = r"^I add a task with a title of (\d+) characters$")]
fn add_long(a: &mut App, n: usize) {
    add(a, "a".repeat(n));
}

#[when(regex = r#"^I (complete|reopen) "([^"]*)"$"#)]
fn complete(a: &mut App, _verb: String, title: String) {
    a.toggle(&title);
}

#[when(regex = r"^I (?:complete|reopen) every task$")]
fn every(a: &mut App) {
    a.open();
    a.outcome = a.act("complete every task");
}

#[when("I complete one of them")]
fn complete_one(a: &mut App) {
    let t = a.titles()[0].clone();
    a.toggle(&t);
}

#[when(regex = r#"^I change "([^"]*)" to "([^"]*)"$"#)]
fn change(a: &mut App, title: String, to: String) {
    a.change(&title, &to);
}

#[when(regex = r#"^I change "([^"]*)" to a title of (\d+) characters$"#)]
fn change_long(a: &mut App, title: String, n: usize) {
    a.change(&title, &"a".repeat(n));
}

#[when(regex = r#"^I start changing "([^"]*)" to "([^"]*)"$"#)]
fn start_change(a: &mut App, title: String, to: String) {
    a.start_change(&title, &to);
}

#[when("I cancel the change")]
fn cancel_change(a: &mut App) {
    a.cancel();
}

#[when(regex = r#"^I delete "([^"]*)"$"#)]
fn delete(a: &mut App, title: String) {
    a.delete_task(&title);
}

#[when("I clear completed tasks")]
fn clear(a: &mut App) {
    a.open();
    a.outcome = a.act("clear completed tasks");
}

#[when(regex = r#"^I filter by "([^"]*)"$"#)]
fn filter(a: &mut App, f: String) {
    a.open();
    if f == "Active" {
        a.outcome = a.act("filter by \"Active\"");
    } else {
        a.filter(&f);
    }
}

#[when(regex = r"^I (?:view|open) my task list$|^I open (?:the app|it for the first time)$")]
fn view_tasks(a: &mut App) {
    a.open();
}

#[when("I restart the app")]
fn restart(a: &mut App) {
    a.restart();
}

#[when(regex = r#"^I view my "([^"]*)" list$"#)]
fn view_list(a: &mut App, list: String) {
    a.open();
    a.view_list(&list);
}

#[when("I view the board")]
fn view_board(a: &mut App) {
    a.open();
    a.switch_board(true);
}

#[when(regex = r#"^I view the board for my "([^"]*)" list$"#)]
fn view_board_for(a: &mut App, list: String) {
    a.open();
    a.view_list(&list);
    a.switch_board(true);
}

#[when(regex = r#"^I move "([^"]*)" to my "([^"]*)" list$"#)]
fn move_to(a: &mut App, title: String, list: String) {
    a.move_to_list(&title, &list);
}

#[when(regex = r#"^I move "([^"]*)" to the top$"#)]
fn move_top(a: &mut App, title: String) {
    a.reorder(&title, 0);
}

#[when(regex = r#"^I change the status of "([^"]*)" to "([^"]*)"$"#)]
fn change_status(a: &mut App, title: String, status: String) {
    a.set_status(&title, &status);
}

#[when(regex = r#"^I add a list "([^"]*)"$"#)]
fn add_list(a: &mut App, name: String) {
    a.open();
    a.add_list(&name);
    a.last = name;
}

#[when(regex = r"^I add a list with a name of (\d+) characters$")]
fn add_list_long(a: &mut App, n: usize) {
    add_list(a, "b".repeat(n));
}

#[when(regex = r#"^I change the name of my "([^"]*)" list to "([^"]*)"$"#)]
fn rename(a: &mut App, list: String, to: String) {
    a.open();
    a.rename(&list, &to);
    a.last = to;
}

#[when(regex = r#"^I change the name of my "([^"]*)" list to a name of (\d+) characters$"#)]
fn rename_long(a: &mut App, list: String, n: usize) {
    rename(a, list, "b".repeat(n));
}

#[when(regex = r#"^I start changing the name of my "([^"]*)" list to "([^"]*)"$"#)]
fn start_rename(a: &mut App, list: String, to: String) {
    a.start_rename(&list, &to);
}

#[when(regex = r#"^I start deleting my "([^"]*)" list$"#)]
fn start_delete(a: &mut App, list: String) {
    a.start_delete_list(&list);
}

#[when(regex = r"^I (confirm|cancel) the deletion$")]
fn confirm(a: &mut App, what: String) {
    a.confirm_delete(what == "confirm");
}

#[when(regex = r#"^I add a status "([^"]*)"$"#)]
fn add_status(a: &mut App, name: String) {
    a.open();
    a.add_status(&name);
    a.last = name;
}

#[when(regex = r"^I add a status with a name of (\d+) characters$")]
fn add_status_long(a: &mut App, n: usize) {
    add_status(a, "b".repeat(n));
}

#[when(regex = r#"^I move the status "([^"]*)" (?:before "([^"]*)"|to the start)$"#)]
fn move_status(a: &mut App, name: String, before: String) {
    let to = if before.is_empty() { 0 } else { a.statuses().iter().position(|s| *s == before).unwrap() };
    a.move_status(&name, to);
}

#[when(regex = r"^I (add a task|complete a task|reopen a task|change a task's title|switch to the board|delete a task|move a task to another list|move a task to another position|add a list|change a task's status|add a status|move a status|change the name of a list|delete a list)$")]
fn generic_action(a: &mut App, action: String) {
    a.perform(&action);
}

#[when("I organise my tasks for the day")]
fn organise(a: &mut App) {
    a.organise_day();
}

#[when("I work it through to done on my board")]
fn work_through(a: &mut App) {
    a.switch_board(true);
    let statuses = a.statuses();
    for s in &statuses[1..] {
        a.set_status("Buy milk", s);
    }
}

#[when("my computer switches to dark appearance")]
fn switch_dark(_: &mut App) {
    set_dark(true);
}

#[when("the app is delivered")]
fn delivered(a: &mut App) {
    let dir = Path::new(env!("CARGO_MANIFEST_DIR"));
    let tree = cargo(dir, &["tree", "-e", "normal", "--depth", "1", "--prefix", "none"]);
    assert!(tree.status.success(), "{}", String::from_utf8_lossy(&tree.stderr));
    let audit = cargo(dir, &["audit"]);
    let audit = if audit.status.success() {
        Ok(())
    } else {
        Err(format!("{}{}", String::from_utf8_lossy(&audit.stdout), String::from_utf8_lossy(&audit.stderr)))
    };
    a.delivered = Some((String::from_utf8_lossy(&tree.stdout).into(), audit));
}

#[when("I run the build command")]
fn build(a: &mut App) {
    let root = PathBuf::from(&a.last);
    let out = Command::new("cargo")
        .args(["build", "--release"])
        .current_dir(root.join("app"))
        .env("CARGO_TARGET_DIR", root.join("target"))
        .output()
        .expect("cargo runs");
    a.outcome = if out.status.success() { Ok(()) } else { Err(String::from_utf8_lossy(&out.stderr).into()) };
}

// ===================== Then =====================

#[then(regex = r"^my task list should contain(, in order)?:$")]
fn should_contain_table(a: &mut App, _in_order: String, step: &Step) {
    let rows = table(step);
    let want: Vec<(String, Option<bool>)> = rows[1..]
        .iter()
        .map(|r| (r[0].clone(), rows[0].get(1).map(|_| r[1] == "completed")))
        .collect();
    let got: Vec<(String, Option<bool>)> = a
        .cards()
        .iter()
        .map(|c| (label(c), rows[0].get(1).map(|_| c.accessible_checked() == Some(true))))
        .collect();
    assert_eq!(got, want);
}

#[then(regex = r#"^my "([^"]*)" list should contain, in order:$"#)]
fn list_should_contain(a: &mut App, list: String, step: &Step) {
    assert_eq!(a.all_titles(Some(&list)), column(step, "title"));
}

#[then(regex = r#"^my task list should contain (?:a task )?"([^"]*)"$"#)]
fn should_contain(a: &mut App, title: String) {
    assert!(a.titles().contains(&title), "{:?}", a.titles());
}

#[then(regex = r#"^my task list should contain an? (active|completed) task "([^"]*)"$"#)]
fn should_contain_state(a: &mut App, state: String, title: String) {
    assert_eq!(a.card(&title).accessible_checked(), Some(state == "completed"));
}

#[then(regex = r#"^my task list should not contain "([^"]*)"$"#)]
fn should_not_contain(a: &mut App, title: String) {
    assert!(!a.all_titles(None).contains(&title));
}

#[then(regex = r#"^my task list should contain (\d+) tasks titled "([^"]*)"$"#)]
fn should_contain_n(a: &mut App, n: usize, title: String) {
    assert_eq!(a.titles().iter().filter(|t| **t == title).count(), n);
}

#[then("my task list should be empty")]
fn should_be_empty(a: &mut App) {
    assert!(a.all_titles(None).is_empty(), "{:?}", a.titles());
}

#[then(regex = r"^the task should be (added|rejected)$")]
fn task_outcome(a: &mut App, outcome: String) {
    let t = a.last.clone();
    assert_eq!(a.titles() == [t], outcome == "added");
    if outcome == "rejected" {
        assert!(a.titles().is_empty());
    }
}

#[then(regex = r#"^"([^"]*)" should be (active|completed)$"#)]
fn should_be(a: &mut App, title: String, state: String) {
    assert_eq!(a.completed(&title), state == "completed");
}

#[then(regex = r#"^"([^"]*)" should be completed in my "([^"]*)" list$"#)]
fn completed_in(a: &mut App, title: String, list: String) {
    let done = a.peek(Some(&list), false, |a| a.card(&title).accessible_checked());
    assert_eq!(done, Some(true));
}

#[then(regex = r"^every task should be (active|completed)$")]
fn every_should_be(a: &mut App, state: String) {
    for t in a.all_titles(None) {
        assert_eq!(a.completed(&t), state == "completed", "{t}");
    }
}

#[then(regex = r#"^every task should have the status "([^"]*)"$"#)]
fn every_status(a: &mut App, status: String) {
    for t in a.all_titles(None) {
        assert_eq!(a.status_of(&t, None), status, "{t}");
    }
}

#[then(regex = r#"^"([^"]*)" should (?:still )?have the status "([^"]*)"$"#)]
fn should_have_status(a: &mut App, title: String, status: String) {
    let list = a.list_names().into_iter().find(|l| a.all_titles(Some(l)).contains(&title));
    assert_eq!(a.status_of(&title, list.as_deref()), status);
}

#[then(regex = r#"^"([^"]*)" should be in the "([^"]*)" column on the board$"#)]
fn in_column(a: &mut App, title: String, status: String) {
    assert_eq!(a.status_of(&title, None), status);
}

#[then(regex = r#"^the "([^"]*)" column on the board should show, in order:$"#)]
fn column_shows(a: &mut App, status: String, step: &Step) {
    let cards = a.peek(None, true, |a| {
        a.columns().into_iter().find(|c| label(c) == status).map(|c| App::column_cards(&c)).expect("the column")
    });
    assert_eq!(cards, column(step, "title"));
}

#[then(regex = r#"^the "([^"]*)" column on the board should be empty$"#)]
fn column_empty(a: &mut App, status: String) {
    let cards = a.peek(None, true, |a| {
        a.columns().into_iter().find(|c| label(c) == status).map(|c| App::column_cards(&c)).expect("the column")
    });
    assert!(cards.is_empty(), "{cards:?}");
}

#[then(regex = r#"^I should see "([^"]*)" on the board$"#)]
fn see_on_board(a: &mut App, title: String) {
    assert!(a.board_shown());
    assert!(a.columns().iter().any(|c| App::column_cards(c).contains(&title)));
}

#[then(regex = r#"^I should not see "([^"]*)"$"#)]
fn not_see(a: &mut App, title: String) {
    let on_board = a.columns().iter().any(|c| App::column_cards(c).contains(&title));
    assert!(!a.titles().contains(&title) && !on_board);
}

#[then(regex = r#"^I should see "([^"]*)"$"#)]
fn see_text(a: &mut App, text: String) {
    assert!(a.find(AccessibleRole::Text, &text).is_some(), "\"{text}\" is not shown");
}

#[then("I should see only:")]
fn see_only(a: &mut App, step: &Step) {
    assert_eq!(a.titles(), column(step, "title"));
}

#[then(regex = r#"^the "([^"]*)" filter should be selected$"#)]
fn filter_selected(a: &mut App, f: String) {
    assert_eq!(a.selected_filter(), f);
}

#[then("I should not be able to clear completed tasks")]
fn cannot_clear(a: &mut App) {
    assert!(a.find(AccessibleRole::Button, "Clear completed").is_none());
}

#[then(regex = r#"^"([^"]*)" should be in my "([^"]*)" list only$"#)]
fn only_in(a: &mut App, title: String, list: String) {
    for l in a.list_names() {
        assert_eq!(a.all_titles(Some(&l)).contains(&title), l == list, "in {l}");
    }
}

#[then(regex = r#"^"([^"]*)" should be last in my "([^"]*)" list$"#)]
fn last_in(a: &mut App, title: String, list: String) {
    assert_eq!(a.all_titles(Some(&list)).last(), Some(&title));
}

#[then(regex = r#"^"([^"]*)" should not be in any list$"#)]
fn in_no_list(a: &mut App, title: String) {
    for l in a.list_names() {
        assert!(!a.all_titles(Some(&l)).contains(&title), "in {l}");
    }
}

#[then(regex = r#"^my "([^"]*)" list should contain a task "([^"]*)"$"#)]
fn list_has(a: &mut App, list: String, title: String) {
    assert!(a.all_titles(Some(&list)).contains(&title));
}

#[then(regex = r"^my lists should be, in order:$")]
fn lists_should_be(a: &mut App, step: &Step) {
    assert_eq!(a.list_names(), column(step, "list"));
}

#[then("my lists should still be My list and Shopping")]
fn lists_still(a: &mut App) {
    assert_eq!(a.list_names(), ["My list", "Shopping"]);
}

#[then(regex = r#"^I should (not )?have a list "([^"]*)"$"#)]
fn have_list(a: &mut App, not: String, name: String) {
    assert_eq!(a.list_names().contains(&name), not.is_empty(), "{:?}", a.list_names());
}

#[then(regex = r#"^I should have one list called "([^"]*)"$"#)]
fn one_list(a: &mut App, name: String) {
    assert_eq!(a.list_names(), [name]);
}

#[then(regex = r#"^I should be viewing my "([^"]*)" list$"#)]
fn should_view(a: &mut App, name: String) {
    assert_eq!(a.current(), name);
    assert!(a.find(AccessibleRole::Text, &name).is_some(), "the heading shows the list's name");
}

#[then(regex = r"^the (list|status) should be (added|rejected)$|^the change should be (kept|rejected)$")]
fn name_outcome(a: &mut App, what: String, outcome: String, change: String) {
    let ok = outcome == "added" || change == "kept";
    let name = a.last.clone();
    let have = if what == "status" { a.statuses() } else { a.list_names() };
    assert_eq!(have.contains(&name), ok, "{have:?}");
}

#[then(regex = r#"^I should not be able to delete my "([^"]*)" list$"#)]
fn cannot_delete(a: &mut App, list: String) {
    // Try every way: the pointer over the entry, the Delete key, and the screen reader.
    let e = a.entry(&list);
    a.hover(&e);
    let lists = a.get(AccessibleRole::List, "Lists");
    if let Some(b) = lists.query_descendants().match_accessible_label(format!("Delete {list}")).find_first() {
        a.click(&b);
        b.invoke_accessible_default_action();
        a.settle();
    }
    a.tab_to(&e);
    a.key(Key::Delete);
    a.key(Key::Return);
    assert!(a.find(AccessibleRole::Text, &format!("Delete {list} and its tasks?")).is_none(), "I was asked to delete it");
    assert_eq!(a.list_names(), [list]);
}

#[then(regex = r"^my statuses should be, in order:$|^the board should show the columns, in order:$|^I should see the columns, in order:$")]
fn statuses_should_be(a: &mut App, step: &Step) {
    assert_eq!(a.statuses(), column(step, "status"));
}

#[then("my statuses should still be Inbox, In progress and Done")]
fn statuses_still(a: &mut App) {
    assert_eq!(a.statuses(), ["Inbox", "In progress", "Done"]);
}

#[then(regex = r#"^I should have a status "([^"]*)"$"#)]
fn have_status(a: &mut App, name: String) {
    assert!(a.statuses().contains(&name));
}

#[then(regex = r#"^the board for my "([^"]*)" list should show a "([^"]*)" column$"#)]
fn board_for_shows(a: &mut App, list: String, status: String) {
    let cols = a.peek(Some(&list), true, |a| a.columns().iter().map(label).collect::<Vec<_>>());
    assert!(cols.contains(&status), "{cols:?}");
}

#[then(regex = r"^the (?:update|task) should be shown$")]
fn update_shown(a: &mut App) {
    a.outcome.clone().unwrap();
    a.assert_offline();
}

#[then("I should not be asked to wait for the network")]
fn not_wait(a: &mut App) {
    a.assert_offline();
    let waiting = a.all().iter().any(|e| ["wait", "connect", "sync", "offline"].iter().any(|w| label(e).to_lowercase().contains(w)));
    assert!(!waiting, "something mentions the network");
}

#[then(regex = r"^my task list should be ready to use$")]
fn ready(a: &mut App) {
    let field = a.get(AccessibleRole::TextInput, "Add a task");
    assert!(a.focused_in(&field), "the add field has focus");
    a.assert_offline();
}

#[then("I should be able to add a task without any setup, sign-in or tutorial")]
fn add_straight_away(a: &mut App) {
    a.count = 0;
    a.type_text("Buy milk", true);
    assert_eq!(a.titles(), ["Buy milk"]);
    assert_eq!(a.count, 1, "adding took more than typing the title");
}

#[then(regex = r"^it should have taken no more than (\d+) interactions$")]
fn took(a: &mut App, limit: usize) {
    a.outcome.clone().unwrap();
    assert!(a.count <= limit, "took {} interactions", a.count);
}

#[then("every action should have been available")]
fn all_available(a: &mut App) {
    assert!(a.unavailable.is_empty(), "{:#?}", a.unavailable);
}

#[then("all my updates should be kept")]
fn updates_kept(a: &mut App) {
    assert!(a.unavailable.is_empty(), "{:#?}", a.unavailable);
    let before = a.everything();
    a.restart();
    assert_eq!(a.everything(), before);
    a.assert_offline();
}

#[then("it should appear as completed in my list")]
fn appears_completed(a: &mut App) {
    a.switch_board(false);
    assert_eq!(a.card("Buy milk").accessible_checked(), Some(true));
}

#[then(regex = r"^the app should use (light|dark) appearance(?: without restarting)?$")]
fn uses_appearance(a: &mut App, look: String) {
    a.open();
    a.settle();
    assert_eq!(a.appearance(), look);
}

#[then("I should not need to scroll sideways to see a task")]
fn no_sideways(a: &mut App) {
    if a.titles().is_empty() {
        a.add_task(&"Buy milk and ".repeat(15));
    }
    let width = a.size.0;
    for c in a.cards() {
        let (p, s) = (c.absolute_position(), c.size());
        assert!(p.x >= 0. && p.x + s.width <= width, "\"{}\" runs off the window", label(&c));
    }
}

#[then("every piece of third-party code it uses at runtime should only draw the interface or store my tasks")]
fn deps_only_ui(a: &mut App) {
    let (tree, _) = a.delivered.clone().unwrap();
    let direct: Vec<&str> = tree.lines().skip(1).filter(|l| !l.trim().is_empty()).map(|l| l.split(' ').next().unwrap()).collect();
    // Slint draws the interface and pulls in everything else; tasks are stored with the standard library.
    assert_eq!(direct, ["slint"], "{tree}");
}

#[then("none of that code should have a known security vulnerability")]
fn no_vulns(a: &mut App) {
    let (_, audit) = a.delivered.clone().unwrap();
    audit.unwrap();
}

#[then("the app should be built with no other setup steps")]
fn built(a: &mut App) {
    a.outcome.clone().unwrap();
    let exe = PathBuf::from(&a.last).join("target/release").join(format!("todo-app{}", std::env::consts::EXE_SUFFIX));
    assert!(exe.exists());
}

// ===================== What this machine can't check =====================

/// Scenarios that can't be automated here, with why. They are reported, never passed.
fn unverifiable(s: &cucumber::gherkin::Scenario) -> Option<&'static str> {
    let steps = s.steps.iter().map(|s| s.value.as_str()).collect::<Vec<_>>().join("\n");
    let on = |p: &str| steps.contains(&format!("installed on {p}"));
    match s.name.as_str() {
        "Use the app on each platform" | "Organise my day on each platform" if on("macOS") || on("Linux") => {
            Some("only Windows is available to run on")
        }
        "Organise my day on each platform" => Some("needs every ux rule, including the modern look and same-on-every-platform checks"),
        "Install without a connection" => Some("there is no installer to run; it needs real-window automation of the installed app"),
        "Start up" | "React to an action" | "Memory use" | "Organise my day on a low-powered computer over a poor connection" => {
            Some("the minimum supported device is not available")
        }
        "Display scaling" => Some("needs a real display at each scaling to judge blurring"),
        "Modern look in each appearance" => Some("typeface, contrast and spacing need a person or a visual checker"),
        "Same screen on every platform" | "Same keyboard shortcuts on every platform" => Some("only Windows is available to run on"),
        "Run the specs against the app" | "The delivered app meets every simplicity rule" => {
            Some("checks this run itself; covered by running cargo llvm-cov over the suite")
        }
        _ => None,
    }
}

fn main() {
    futures::executor::block_on(
        App::cucumber()
            .max_concurrent_scenarios(1)
            .fail_on_skipped()
            .filter_run_and_exit("../specs", |f, _, s| match unverifiable(s) {
                Some(why) => {
                    eprintln!("UNVERIFIABLE {} > {}: {why}", f.name, s.name);
                    false
                }
                None => true,
            }),
    );
}
