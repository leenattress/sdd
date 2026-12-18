Feature: Changing lists
  As a person whose areas of life change
  I want to change the name of a list
  So that my lists stay accurate

  Rule: Changing a list's name keeps its tasks and its place

    Scenario: Change a list's name
      Given my lists are, in order:
        | list     |
        | My list  |
        | Shopping |
      When I change the name of my "My list" list to "Home"
      Then my lists should be, in order:
        | list     |
        | Home     |
        | Shopping |

    Scenario: Changing a list's name keeps its tasks
      Given my "My list" list contains, in order:
        | title        | status      |
        | Buy milk     | In progress |
        | Walk the dog | Inbox       |
      When I change the name of my "My list" list to "Home"
      Then my "Home" list should contain, in order:
        | title        |
        | Buy milk     |
        | Walk the dog |
      And "Buy milk" should still have the status "In progress"

    Scenario: The list I am viewing stays in view after its name changes
      Given I am viewing my "My list" list
      When I change the name of my "My list" list to "Home"
      Then I should be viewing my "Home" list

  Rule: Changed list names follow the same rules as new list names
    A list's new name is compared only with my other lists, so changing just the case of
    its own name is allowed.

    Scenario: Surrounding whitespace is trimmed from a changed name
      When I change the name of my "My list" list to "   Home   "
      Then I should have a list "Home"

    Scenario Outline: Invalid changed names are rejected
      Given my lists are My list and Shopping
      When I change the name of my "My list" list to <name>
      Then my lists should still be My list and Shopping

      Examples:
        | description                | name       |
        | empty                      | ""         |
        | spaces only                | "   "      |
        | same as another list       | "Shopping" |
        | differs only in case       | "shopping" |

    Scenario Outline: Changed name length limits
      When I change the name of my "My list" list to a name of <length> characters
      Then the change should be <outcome>

      Examples:
        | length | outcome  |
        | 30     | kept     |
        | 31     | rejected |

    Scenario: Changing only the case of a list's own name
      Given my lists are My list and Shopping
      When I change the name of my "My list" list to "My List"
      Then I should have a list "My List"

  Rule: A cancelled change leaves the list's name unchanged

    Scenario: Cancel a change to a list's name
      Given my lists are My list and Shopping
      When I start changing the name of my "My list" list to "Home"
      But I cancel the change
      Then my lists should still be My list and Shopping
