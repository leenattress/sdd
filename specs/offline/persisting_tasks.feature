Feature: Persisting tasks
  As a person who comes back to my list later
  I want my tasks to be saved automatically
  So that I don't lose my work

  Rule: Every update is saved without an explicit save action

    Scenario Outline: Updates survive restarting the app
      Given my task list contains an active task "Buy milk"
      And I have <update>
      When I restart the app
      Then <outcome>

      Examples:
        | update                                          | outcome                                        |
        | added a task "Walk the dog"                     | my task list should contain "Walk the dog"     |
        | completed "Buy milk"                            | "Buy milk" should be completed                 |
        | changed "Buy milk" to "Buy bread"               | my task list should contain a task "Buy bread" |
        | deleted "Buy milk"                              | my task list should be empty                   |
        | changed the name of my "My list" list to "Home" | I should have a list "Home"                    |

    Scenario: A deleted list stays deleted after restarting the app
      Given my lists are My list and Shopping
      And I have deleted my "Shopping" list
      When I restart the app
      Then I should not have a list "Shopping"

  Rule: An empty list is shown when nothing has been saved

    Scenario: First use
      Given I have never used the app
      When I open the app
      Then my task list should be empty
      And I should see "0 items left"
