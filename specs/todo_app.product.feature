@product
Feature: Todo app
  As someone with an unreliable connection and an old, low-powered computer
  I want a simple desktop task app that always works, on Windows, macOS or Linux
  So that I can organise my tasks wherever I am, with whatever computer I have

  Rule: My tasks are always available, whatever the network
    Organising my tasks for the day means adding, changing, completing, reopening, moving
    and deleting tasks, lists and statuses, completing or reopening every task, clearing
    completed tasks, filtering tasks, and switching lists and views.

    Scenario: Organise my day with no connection
      Given I have no network connection
      When I organise my tasks for the day
      Then all my updates should be kept

  @nfr
  Rule: The app works on the weakest computers I might own

    Scenario: Organise my day on a low-powered computer over a poor connection
      Given I am using the minimum supported device
      And I have a poor network connection
      When I organise my tasks for the day
      Then the app should stay responsive throughout

  @nfr
  Rule: The app is a simple, modern desktop app that is the same on Windows, macOS and Linux

    Scenario Outline: Organise my day on each platform
      Given the app is installed on <platform>
      When I organise my tasks for the day
      Then it should meet every ux rule

      Examples:
        | platform |
        | Windows  |
        | macOS    |
        | Linux    |

  Rule: I can take a task from idea to done

    Scenario: Work a task through to completion
      Given I have captured a task in a list
      When I work it through to done on my board
      Then it should appear as completed in my list

  @nfr
  Rule: The app stays small and simple

    Scenario: The delivered app meets every simplicity rule
      When the app is delivered
      Then it should meet every simplicity rule
