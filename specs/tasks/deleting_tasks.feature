Feature: Deleting tasks
  As a person tidying my list
  I want to delete tasks I no longer need
  So that my list only shows what matters

  Rule: A deleted task is removed regardless of its status

    Scenario Outline: Delete a task
      Given my task list contains a <state> task "Buy milk"
      When I delete "Buy milk"
      Then my task list should not contain "Buy milk"

      Examples:
        | state     |
        | active    |
        | completed |

    Scenario: Deleting one task leaves the others in order
      Given my task list contains, in order:
        | title        |
        | Buy milk     |
        | Walk the dog |
        | Pay rent     |
      When I delete "Walk the dog"
      Then my task list should contain, in order:
        | title    |
        | Buy milk |
        | Pay rent |

  Rule: Completed tasks can be cleared in one action

    Scenario: Clear completed tasks
      Given my task list contains:
        | title        | state     |
        | Buy milk     | completed |
        | Walk the dog | active    |
        | Pay rent     | completed |
      When I clear completed tasks
      Then my task list should contain:
        | title        | state  |
        | Walk the dog | active |

    Scenario: Clear completed is unavailable when nothing is completed
      Given my task list has 2 active tasks and 0 completed tasks
      When I view my task list
      Then I should not be able to clear completed tasks
