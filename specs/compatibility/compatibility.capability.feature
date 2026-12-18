@capability @nfr
Feature: Broad system compatibility
  As someone using whatever computer I have
  I want the app to run on Windows, macOS and Linux, including old and low-powered machines
  So that my computer is never the reason I can't manage my tasks

  Rule: The app is a desktop application on every supported platform
    Supported platforms, all primary targets, and the oldest version of each:
    - Windows 10
    - macOS 10.15, or macOS 11 on ARM
    - Ubuntu 20.04 or equivalent Linux, with an X11 or Wayland desktop
    Supported processors are x86 and ARM, both 32-bit and 64-bit, wherever the platform
    version runs on them. Available means I can complete each action the product file
    enumerates for organising my tasks for the day.

    Scenario Outline: Use the app on each platform
      Given the app is installed on <platform>
      When I organise my tasks for the day
      Then every action should have been available

      Examples:
        | platform |
        | Windows  |
        | macOS    |
        | Linux    |

    Scenario: Install without a connection
      Given I have the app's installer
      And I have no network connection
      When I install the app
      Then I should be able to add a task straight away

  Rule: The app is responsive on the minimum supported device
    The minimum supported device is any supported platform at its oldest version, with
    a processor at that version's documented minimum speed, 2 GB of memory and a
    1366 × 768 display at 100% scaling, measured from a cold start with networking
    switched off. The app's memory is every process belonging to the app, including
    helpers it starts; the operating system's own persistent services are not counted.

    Scenario: Start up
      Given I am using the minimum supported device
      When I open the app
      Then my task list should be ready to use within 1 second

    Scenario: React to an action
      Given I am using the minimum supported device
      And my task list contains 500 tasks
      When I complete a task
      Then the update should be shown within 100 milliseconds

    Scenario: Memory use
      Given I am using the minimum supported device
      And my task list contains 500 tasks
      When I organise my tasks for the day
      Then the app should never use more than 50 MB of memory

  Rule: Every action is available with any single input method
    Typing text always needs a keyboard, which every supported computer has. With only a
    pointer, every action except typing text is done with the pointer. Available means
    I can complete each action the product file enumerates for organising my tasks for
    the day, within that exception.

    Scenario Outline: Use the app with one input method
      Given I can only use <input>
      When I organise my tasks for the day
      Then <available> should have been available

      Examples:
        | input           | available                       |
        | a keyboard      | every action                    |
        | a pointer       | every action except typing text |
        | a screen reader | every action                    |

  Rule: The layout fits any window size from the minimum window size upwards
    The minimum window size is 640 × 480 pixels.

    Scenario Outline: Window sizes
      Given the app window is <width> × <height> pixels
      When I open my task list
      Then I should not need to scroll sideways to see a task

      Examples:
        | width | height |
        | 640   | 480    |
        | 1366  | 768    |
        | 3840  | 2160   |

  Rule: The app is drawn at any display scaling with no blurring
    Any scaling the operating system offers for the display, including 100%, 150% and 200%.

    Scenario Outline: Display scaling
      Given my display scaling is <scaling>%
      When I open my task list
      Then text and icons should be drawn at the display's scaling
      And no text or icon should be blurred

      Examples:
        | scaling |
        | 100     |
        | 150     |
        | 200     |

  Rule: The app works with optional system features turned off
    Available means I can complete each action the product file enumerates for
    organising my tasks for the day.

    Scenario Outline: Optional features unavailable
      Given <feature> is turned off on my computer
      When I organise my tasks for the day
      Then every action should have been available

      Examples:
        | feature                       |
        | animation                     |
        | hardware graphics acceleration |
