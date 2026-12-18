Feature: Changing tasks
  As a person whose plans change
  I want to change the title of a task
  So that my list stays accurate

  Rule: A saved change replaces the title and keeps the status

    Scenario: Change an active task's title
      Given my task list contains an active task "Buy milk"
      When I change "Buy milk" to "Buy oat milk"
      Then my task list should contain an active task "Buy oat milk"
      And my task list should not contain "Buy milk"

    Scenario: Change a completed task's title
      Given my task list contains a completed task "Buy milk"
      When I change "Buy milk" to "Buy oat milk"
      Then my task list should contain a completed task "Buy oat milk"

    Scenario: Changing a title keeps the task's position
      Given my task list contains, in order:
        | title        |
        | Buy milk     |
        | Walk the dog |
        | Pay rent     |
      When I change "Walk the dog" to "Walk the cat"
      Then my task list should contain, in order:
        | title        |
        | Buy milk     |
        | Walk the cat |
        | Pay rent     |

  Rule: Changed titles follow the same rules as new titles

    Scenario: Whitespace is trimmed when saving a change
      Given my task list contains a task "Buy milk"
      When I change "Buy milk" to "  Buy oat milk  "
      Then my task list should contain a task "Buy oat milk"

    Scenario: Saving a blank title is rejected
      Given my task list contains a task "Buy milk"
      When I change "Buy milk" to ""
      Then my task list should contain a task "Buy milk"

    Scenario: Saving a title over 200 characters is rejected
      Given my task list contains a task "Buy milk"
      When I change "Buy milk" to a title of 201 characters
      Then my task list should contain a task "Buy milk"

  Rule: A cancelled change leaves the task unchanged

    Scenario: Cancel a change
      Given my task list contains a task "Buy milk"
      When I start changing "Buy milk" to "Buy bread"
      But I cancel the change
      Then my task list should contain a task "Buy milk"
      And my task list should not contain "Buy bread"
