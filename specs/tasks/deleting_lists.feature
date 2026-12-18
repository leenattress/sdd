Feature: Deleting lists
  As a person tidying my lists
  I want to delete a list I no longer need, without losing one by accident
  So that my lists only show what matters

  Rule: Deleting a list deletes its tasks, and only after I confirm
    Confirming is a second, deliberate action after asking to delete, so a list and its
    tasks are never lost by one slip.

    Scenario: Delete a list and its tasks
      Given my lists are My list and Shopping
      And my "Shopping" list contains a task "Buy milk"
      When I start deleting my "Shopping" list
      And I confirm the deletion
      Then my lists should be, in order:
        | list    |
        | My list |
      And "Buy milk" should not be in any list

    Scenario: Cancel deleting a list
      Given my lists are My list and Shopping
      And my "Shopping" list contains a task "Buy milk"
      When I start deleting my "Shopping" list
      But I cancel the deletion
      Then my lists should still be My list and Shopping
      And my "Shopping" list should contain a task "Buy milk"

    Scenario: Deleting a list leaves my other lists in order
      Given my lists are, in order:
        | list     |
        | My list  |
        | Shopping |
        | Work     |
      When I start deleting my "Shopping" list
      And I confirm the deletion
      Then my lists should be, in order:
        | list    |
        | My list |
        | Work    |

    Scenario: Deleting the list I am viewing shows my first list
      Given my lists are My list and Shopping
      And I am viewing my "Shopping" list
      When I start deleting my "Shopping" list
      And I confirm the deletion
      Then I should be viewing my "My list" list

  Rule: I always have at least one list

    Scenario: My only list can't be deleted
      Given my lists are, in order:
        | list    |
        | My list |
      When I view my task list
      Then I should not be able to delete my "My list" list
