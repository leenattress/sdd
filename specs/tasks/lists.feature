Feature: Lists
  As a person with different areas of my life
  I want to keep my tasks in separate lists
  So that I only see the tasks that matter right now

  Rule: A new list is added after my other lists

    Scenario: Add a list
      Given my lists are, in order:
        | list     |
        | My list  |
        | Shopping |
      When I add a list "Work"
      Then my lists should be, in order:
        | list     |
        | My list  |
        | Shopping |
        | Work     |

    Scenario: A new list is empty
      Given my lists are My list and Work
      And my "Work" list is empty
      When I view my "Work" list
      Then my task list should be empty

  Rule: List names are trimmed, not blank, unique and no longer than 30 characters

    Scenario: Surrounding whitespace is removed from the name
      When I add a list "   Work   "
      Then I should have a list "Work"

    Scenario Outline: Invalid list names are rejected
      Given my lists are My list and Shopping
      When I add a list <name>
      Then my lists should still be My list and Shopping

      Examples:
        | description             | name       |
        | empty                   | ""         |
        | spaces only             | "   "      |
        | same as an existing one | "Shopping" |
        | differs only in case    | "shopping" |

    Scenario Outline: List name length limits
      When I add a list with a name of <length> characters
      Then the list should be <outcome>

      Examples:
        | length | outcome  |
        | 30     | added    |
        | 31     | rejected |

  Rule: I can switch to another list

    Scenario: View another list
      Given my "Shopping" list contains a task "Buy milk"
      And I am viewing my "My list" list
      When I view my "Shopping" list
      Then my task list should contain a task "Buy milk"

  Rule: The list I was viewing is kept when the app is restarted

    Scenario: Restarting keeps the list I was viewing
      Given I am viewing my "Shopping" list
      When I restart the app
      Then I should be viewing my "Shopping" list
