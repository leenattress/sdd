Feature: Filtering tasks
  As a person with a long list
  I want to view only the tasks I care about right now
  So that I can focus

  Background:
    Given my task list contains:
      | title        | state     |
      | Buy milk     | active    |
      | Walk the dog | completed |
      | Pay rent     | active    |

  Rule: Each filter shows only matching tasks, in list order

    Scenario: Show all tasks
      When I filter by "All"
      Then I should see only:
        | title        |
        | Buy milk     |
        | Walk the dog |
        | Pay rent     |

    Scenario: Show active tasks
      When I filter by "Active"
      Then I should see only:
        | title    |
        | Buy milk |
        | Pay rent |

    Scenario: Show completed tasks
      When I filter by "Completed"
      Then I should see only:
        | title        |
        | Walk the dog |

  Rule: The list shows all tasks by default

    Scenario: No filter chosen
      When I open my task list
      Then the "All" filter should be selected

  Rule: A filter stays applied as tasks change

    Scenario: Completing a task hides it from the Active filter
      Given I am filtering by "Active"
      When I complete "Buy milk"
      Then I should not see "Buy milk"

    Scenario: Adding a task while filtering by Completed
      Given I am filtering by "Completed"
      When I add a task "Call mum"
      Then I should not see "Call mum"
      And I should see "3 items left"

  Rule: One filter applies to all my lists

    Scenario: Switching lists keeps the filter
      Given I am filtering by "Active"
      And my "Shopping" list contains a task "Buy bread"
      When I view my "Shopping" list
      Then the "Active" filter should be selected

  Rule: The selected filter is kept when the app is restarted

    Scenario: Restarting keeps the filter
      Given I am filtering by "Completed"
      When I restart the app
      Then the "Completed" filter should be selected
