Feature: Adding tasks
  As a busy person
  I want to capture tasks as soon as I think of them
  So that I don't forget what I need to do

  Rule: A new task is added to the end of the list as active

    Scenario: Add a task to an empty list
      Given my task list is empty
      When I add a task "Buy milk"
      Then my task list should contain:
        | title    | state  |
        | Buy milk | active |

    Scenario: New tasks are added after existing ones
      Given my task list contains:
        | title    | state  |
        | Buy milk | active |
      When I add a task "Walk the dog"
      Then my task list should contain, in order:
        | title        | state  |
        | Buy milk     | active |
        | Walk the dog | active |

  Rule: Titles are trimmed and must not be blank

    Scenario: Surrounding whitespace is removed from the title
      Given my task list is empty
      When I add a task "   Buy milk   "
      Then my task list should contain a task "Buy milk"

    Scenario Outline: Blank titles are rejected
      Given my task list is empty
      When I add a task <title>
      Then my task list should be empty

      Examples:
        | description | title |
        | empty       | ""    |
        | spaces only | "   " |

  Rule: Duplicate titles are allowed

    Scenario: Add a task with the same title as an existing one
      Given my task list contains a task "Buy milk"
      When I add a task "Buy milk"
      Then my task list should contain 2 tasks titled "Buy milk"

  Rule: Titles have a maximum length of 200 characters
    Characters are counted one per letter, number or symbol.

    Scenario Outline: Title length limits
      Given my task list is empty
      When I add a task with a title of <length> characters
      Then the task should be <outcome>

      Examples:
        | length | outcome  |
        | 1      | added    |
        | 200    | added    |
        | 201    | rejected |
