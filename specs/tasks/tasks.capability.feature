@capability
Feature: Task management
  As a person with things to do
  I want to capture, organise and work through my tasks
  So that I always know what to do next

  Rule: Every task belongs to exactly one list

    Scenario: New tasks go into the list I am viewing
      Given I am viewing my "Shopping" list
      When I add a task "Buy milk"
      Then "Buy milk" should be in my "Shopping" list only

    Scenario: First use starts with one list
      Given I have never used the app
      When I open the app
      Then I should have one list called "My list"

    Scenario: Acting on one of two tasks with the same title uses its position
      Given my "My list" list contains, in order:
        | title    | state  |
        | Buy milk | active |
        | Buy milk | active |
      When I complete the 2nd "Buy milk" in my "My list" list
      Then the 1st "Buy milk" in my "My list" list should be active
      And the 2nd "Buy milk" in my "My list" list should be completed

  Rule: Every task has exactly one status, shown as a column on the board

    Scenario: New tasks start in Inbox
      When I add a task "Buy milk"
      Then "Buy milk" should have the status "Inbox"

    Scenario: Change a task's status
      Given "Buy milk" has the status "Inbox"
      When I change the status of "Buy milk" to "In progress"
      Then "Buy milk" should be in the "In progress" column on the board

  Rule: My list and its board show the same tasks

    Scenario: Cards in a column follow my list order
      Given my "My list" list contains, in order:
        | title        | status      |
        | Buy milk     | Inbox       |
        | Walk the dog | In progress |
        | Pay rent     | Inbox       |
      When I change the status of "Walk the dog" to "Inbox"
      Then the "Inbox" column on the board should show, in order:
        | title        |
        | Buy milk     |
        | Walk the dog |
        | Pay rent     |

  Rule: The board shows one list at a time

    Scenario: Board for a list
      Given my "Shopping" list contains a task "Buy milk"
      And my "My list" list contains a task "Pay rent"
      When I view the board for my "Shopping" list
      Then I should see "Buy milk" on the board
      But I should not see "Pay rent"
