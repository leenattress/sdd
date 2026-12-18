Feature: Persisting tasks
  As a person who comes back to my list later
  I want my tasks to be saved automatically
  So that I don't lose my work

  Rule: Every update is saved without an explicit save action
    Every update saves my tasks, lists and statuses, including added, moved and
    renamed ones. The selected filter and the list I was viewing are also kept
    when the app is restarted. The app opens on my task list, not the board.

    Scenario Outline: Updates survive restarting the app
      Given my task list contains an active task "Buy milk"
      When I <action>
      And I restart the app
      Then <outcome>

      Examples:
        | action                                              | outcome                                        |
        | add a task "Walk the dog"                           | my task list should contain "Walk the dog"     |
        | complete "Buy milk"                                 | "Buy milk" should be completed                 |
        | change "Buy milk" to "Buy bread"                    | my task list should contain a task "Buy bread" |
        | delete "Buy milk"                                   | my task list should be empty                   |
        | change the status of "Buy milk" to "In progress"    | "Buy milk" should have the status "In progress" |
        | add a status "Waiting"                              | I should have a status "Waiting"               |
        | change the name of my "My list" list to "Home"      | I should have a list "Home"                    |

    Scenario: A deleted list stays deleted after restarting the app
      Given my lists are My list and Shopping
      When I start deleting my "Shopping" list
      And I confirm the deletion
      And I restart the app
      Then I should not have a list "Shopping"

  Rule: An empty list is shown when nothing has been saved

    Scenario: First use
      Given I have never used the app
      When I open the app
      Then my task list should be empty
      And I should see "0 items left"
