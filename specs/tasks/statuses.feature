Feature: Statuses
  As a person with my own way of working
  I want to add my own statuses and choose the order they appear on the board
  So that the board matches how I actually work

  Rule: First use starts with the statuses Inbox, In progress and Done

    Scenario: Default statuses
      Given I have never used the app
      When I view the board
      Then I should see the columns, in order:
        | status      |
        | Inbox       |
        | In progress |
        | Done        |

  Rule: A new status is added just before Done

    Scenario: Add a status
      Given my statuses are, in order:
        | status      |
        | Inbox       |
        | In progress |
        | Done        |
      When I add a status "Waiting"
      Then my statuses should be, in order:
        | status      |
        | Inbox       |
        | In progress |
        | Waiting     |
        | Done        |

    Scenario: A new status is empty
      When I add a status "Waiting"
      Then the "Waiting" column on the board should be empty

  Rule: Status names are trimmed, not blank, unique and no longer than 30 characters

    Scenario: Surrounding whitespace is removed from the name
      When I add a status "   Waiting   "
      Then I should have a status "Waiting"

    Scenario Outline: Invalid status names are rejected
      Given my statuses are Inbox, In progress and Done
      When I add a status <name>
      Then my statuses should still be Inbox, In progress and Done

      Examples:
        | description              | name          |
        | empty                    | ""            |
        | spaces only              | "   "         |
        | same as an existing one  | "In progress" |
        | differs only in case     | "in progress" |

    Scenario Outline: Status name length limits
      When I add a status with a name of <length> characters
      Then the status should be <outcome>

      Examples:
        | length | outcome  |
        | 30     | added    |
        | 31     | rejected |

  Rule: I can choose the order statuses appear on the board

    Scenario: Move a status
      Given my statuses are, in order:
        | status      |
        | Inbox       |
        | In progress |
        | Waiting     |
        | Done        |
      When I move the status "Waiting" before "In progress"
      Then the board should show the columns, in order:
        | status      |
        | Inbox       |
        | Waiting     |
        | In progress |
        | Done        |

    Scenario: Moving a status keeps its tasks
      Given "Buy milk" has the status "Waiting"
      When I move the status "Waiting" to the start
      Then "Buy milk" should still have the status "Waiting"

  Rule: Only Done means completed, wherever it appears

    Scenario Outline: Completion follows the status, not its position
      Given my statuses are Done, Inbox, In progress and Waiting
      And my task list contains an active task "Buy milk"
      When I change the status of "Buy milk" to "<status>"
      Then "Buy milk" should be <state>

      Examples:
        | status      | state     |
        | Done        | completed |
        | In progress | active    |
        | Waiting     | active    |

  Rule: Statuses are shared by all my lists

    Scenario: A status added while viewing one list appears on every board
      Given I am viewing the board for my "Shopping" list
      When I add a status "Waiting"
      Then the board for my "My list" list should show a "Waiting" column
