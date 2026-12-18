Feature: Moving tasks
  As a person reorganising my work
  I want to move tasks between lists and within a list
  So that each task sits where I need it

  Rule: Moving a task to another list keeps its status and puts it last there

    Scenario: Move a task to another list
      Given my "My list" list contains a task "Buy milk" with the status "In progress"
      And my "Shopping" list contains a task "Buy bread"
      When I move "Buy milk" to my "Shopping" list
      Then "Buy milk" should be in my "Shopping" list only
      And "Buy milk" should be last in my "Shopping" list
      And "Buy milk" should still have the status "In progress"

  Rule: My order of tasks is kept when I move a task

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
