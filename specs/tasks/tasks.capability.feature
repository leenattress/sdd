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

    Scenario: Move a task to another list
      Given my "My list" list contains a task "Buy milk" with the status "In progress"
      And my "Shopping" list contains a task "Buy bread"
      When I move "Buy milk" to my "Shopping" list
      Then "Buy milk" should be in my "Shopping" list only
      And "Buy milk" should be last in my "Shopping" list
      And "Buy milk" should still have the status "In progress"

  Rule: My order of tasks is kept

    Scenario: Reorder a task
      Given my "My list" list contains, in order:
        | title        |
        | Buy milk     |
        | Walk the dog |
        | Pay rent     |
      When I move "Pay rent" to the top
      Then my "My list" list should contain, in order:
        | title        |
        | Pay rent     |
        | Buy milk     |
        | Walk the dog |

  Rule: Every task has exactly one status, shown as a column on the board

    Scenario: New tasks start in Inbox
      When I add a task "Buy milk"
      Then "Buy milk" should have the status "Inbox"

    Scenario: Change a task's status
      Given "Buy milk" has the status "Inbox"
      When I change the status of "Buy milk" to "In progress"
      Then "Buy milk" should be in the "In progress" column on the board

  Rule: My list and its board show the same tasks

    Scenario: Changing a task's status to Done completes it
      Given my "My list" list contains an active task "Buy milk"
      When I change the status of "Buy milk" to "Done"
      Then "Buy milk" should be completed in my "My list" list

    Scenario: Completing a task changes its status to Done
      Given "Buy milk" has the status "In progress"
      When I complete "Buy milk"
      Then "Buy milk" should be in the "Done" column on the board

    Scenario: Reopening a task changes its status to Inbox
      Given "Buy milk" has the status "Done"
      When I reopen "Buy milk"
      Then "Buy milk" should be in the "Inbox" column on the board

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
