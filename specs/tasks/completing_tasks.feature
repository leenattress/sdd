Feature: Completing tasks
  As a person working through my tasks
  I want to complete tasks
  So that I can see what is left to do

  Rule: A task can be completed and reopened

    Scenario: Complete an active task
      Given my task list contains an active task "Buy milk"
      When I complete "Buy milk"
      Then "Buy milk" should be completed

    Scenario: Reopen a completed task
      Given my task list contains a completed task "Buy milk"
      When I reopen "Buy milk"
      Then "Buy milk" should be active
      And "Buy milk" should have the status "Inbox"

    Scenario: Completing a task does not affect other tasks
      Given my task list contains:
        | title        | state  |
        | Buy milk     | active |
        | Walk the dog | active |
      When I complete "Buy milk"
      Then "Walk the dog" should be active

  Rule: All tasks can be completed or reopened at once

    Scenario: Complete all when some tasks are active
      Given my task list contains:
        | title        | state     |
        | Buy milk     | active    |
        | Walk the dog | completed |
      When I complete every task
      Then every task should be completed

    Scenario: Reopen all when every task is completed
      Given my task list contains:
        | title        | state     |
        | Buy milk     | completed |
        | Walk the dog | completed |
      When I reopen every task
      Then every task should be active
      And every task should have the status "Inbox"

    Scenario: Complete all acts on every task, whatever the filter
      Given my task list contains:
        | title        | state     |
        | Buy milk     | active    |
        | Walk the dog | completed |
      And I am filtering by "Completed"
      When I complete every task
      Then every task should be completed

    Scenario: Complete all is unavailable when there are no tasks
      Given my task list is empty
      When I view my task list
      Then I should not be able to complete every task

  Rule: The list shows how many active tasks remain

    Scenario Outline: Remaining count wording
      Given my task list has <active> active tasks and <completed> completed tasks
      When I view my task list
      Then I should see "<message>"

      Examples:
        | active | completed | message      |
        | 0      | 2         | 0 items left |
        | 1      | 0         | 1 item left  |
        | 2      | 1         | 2 items left |

    Scenario: Remaining count updates when a task is completed
      Given my task list has 3 active tasks
      When I complete one of them
      Then I should see "2 items left"
