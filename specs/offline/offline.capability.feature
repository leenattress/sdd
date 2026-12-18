@capability
Feature: Working offline
  As someone whose connection is often missing, slow or unreliable
  I want the app to work fully without a network
  So that the network never stops me managing my tasks

  Rule: Every action works without a connection
    Offline means I have no network connection. Shown means the action's usual
    visible result in the tasks features: an added task is in the list, a deleted
    list is gone, and so on.

    Scenario Outline: Act on my tasks while offline
      Given I have no network connection
      When I <action>
      Then the update should be shown

      Examples:
        | action                            |
        | add a task                        |
        | change a task's title             |
        | complete a task                   |
        | reopen a task                     |
        | move a task to another position   |
        | move a task to another list       |
        | change a task's status            |
        | add a list                        |
        | add a status                      |
        | delete a task                     |
        | change the name of a list         |
        | delete a list                     |
        | move a status                     |
        | clear completed tasks             |
        | complete every task               |
        | reopen every task                 |

  @nfr
  Rule: A poor connection never slows me down
    A poor connection is 50 kbps, with 2 seconds of latency and 20% packet loss, dropping
    out for up to 60 seconds at a time.

    Scenario: Act while the connection is poor
      Given I have a poor network connection
      When I add a task
      Then the task should be shown

  Rule: The app never needs a connection to start

    Scenario: Start with no connection
      Given the app is installed
      And I have no network connection
      When I open the app
      Then my task list should be ready to use
