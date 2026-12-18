@capability @nfr
Feature: Simple, modern user experience
  As someone who just wants to get through my tasks
  I want an app that is obvious to use, looks current and feels the same on every computer
  So that I spend my time on my tasks, not on the app

  Rule: I can start using the app straight away
    On first use the app opens with one empty list, "My list", showing
    "0 items left", the statuses Inbox, In progress and Done, and a task can be
    added without any setup. The owning scenarios are in
    specs/tasks/tasks.capability.feature, specs/tasks/statuses.feature and
    specs/offline/persisting_tasks.feature.

    Scenario: First use
      Given I have just installed the app
      When I open it for the first time
      Then I should be able to add a task without any setup, sign-in or tutorial

  Rule: Frequent actions take no more than 2 interactions, and every other action no more than 3
    An interaction is one click, one key press or keyboard shortcut, or one screen-reader
    command. Double-clicking counts as one interaction. Typing text and confirming it
    with Enter counts as one interaction.
    Frequent actions are adding, completing and reopening a task, changing a task's title,
    filtering and switching to the board. Counting starts from the screen the action belongs
    to, with the task already in reach. Moving between tasks doesn't count.

    Scenario Outline: Interactions per action
      When I <action>
      Then it should have taken no more than <limit> interactions

      Examples:
        | action                          | limit |
        | add a task                      | 2     |
        | complete a task                 | 2     |
        | complete every task             | 3     |
        | reopen a task                   | 2     |
        | reopen every task               | 3     |
        | change a task's title           | 2     |
        | filter by "Active"              | 2     |
        | switch to the board             | 2     |
        | delete a task                   | 3     |
        | move a task to another list     | 3     |
        | move a task to another position | 3     |
        | clear completed tasks           | 3     |
        | add a list                      | 3     |
        | change a task's status          | 3     |
        | add a status                    | 3     |
        | move a status                   | 3     |
        | change the name of a list       | 3     |
        | delete a list                   | 3     |

  Rule: The interface has a modern look
    A modern look means all of these hold:
    - one typeface: the platform's own system sans-serif
    - one accent colour, with neutral greys for everything else
    - flat surfaces with no bevels, gradients or textures
    - spacing and sizes in multiples of 4 pixels at 100% scaling, except 1-pixel hairlines
    - text contrast of at least 4.5:1 against its background, in both light and dark appearance
    - no more than 3 font sizes on a screen

    Scenario Outline: Modern look in each appearance
      Given my computer uses <appearance> appearance
      When I view my task list
      Then the interface should have a modern look

      Examples:
        | appearance |
        | light      |
        | dark       |

  Rule: The app follows my computer's appearance

    Scenario Outline: Appearance at start up
      Given my computer uses <appearance> appearance
      When I open the app
      Then the app should use <appearance> appearance

      Examples:
        | appearance |
        | light      |
        | dark       |

    Scenario: Appearance changes while the app is open
      Given the app is open in light appearance
      When my computer switches to dark appearance
      Then the app should use dark appearance without restarting

  Rule: The app looks and behaves the same on every platform
    The same window, opened at the same size, appearance and scaling, shows the same
    layout, wording, colours and icons on every platform. Text may take more or less
    room in a different system typeface, without moving the layout. The only differences
    allowed are the window frame drawn by the operating system, the system sans-serif
    typeface, and the primary modifier key: Ctrl on Windows and Linux, Cmd on macOS.

    Scenario: Same screen on every platform
      Given my task list contains the same tasks on Windows, macOS and Linux
      When I view my task list on each platform
      Then it should look the same on every platform

    Scenario: Same keyboard shortcuts on every platform
      Given I know the keyboard shortcuts on one platform
      When I use the app on another platform
      Then every shortcut should be the same, using that platform's primary modifier key
