@capability
Feature: Simplicity
  As the person maintaining the app
  I want the delivered code to stay small and plain
  So that one person can understand, change and regenerate it quickly

  Rule: Third-party runtime dependencies are only used to draw the interface or store my tasks, and have no known security vulnerabilities
    Third-party code includes everything a dependency itself pulls in. Parts of the
    operating system the app runs on are not third-party dependencies. A vulnerability
    is known if a public security advisory database lists it when the app is delivered.

    Scenario: Inspect runtime dependencies
      When the app is delivered
      Then every piece of third-party code it uses at runtime should only draw the interface or store my tasks
      And none of that code should have a known security vulnerability

  Rule: The app builds and starts with a single command each

    Scenario: Build from a clean checkout
      Given a clean copy of the source
      When I run the build command
      Then the app should be built with no other setup steps

  Rule: Every behaviour in the code is covered by a spec

    Scenario: Run the specs against the app
      When the full set of specs is run against the delivered app
      Then every scenario should pass
      And no code should be left unused by the scenarios
