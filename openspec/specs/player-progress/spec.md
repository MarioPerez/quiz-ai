# player-progress Specification

## Purpose

Keeps the single player's progress (total points and best streak ever) in the browser across rounds and reloads, and defines when it changes and how unreadable saved data is handled.

## Requirements

### Requirement: Progress is kept in the browser across reloads
The system SHALL keep the player's total points and best streak ever in the browser, so they are the same after a page reload or a new visit in the same browser. There SHALL be no account and no server-side copy.

#### Scenario: Progress survives a reload
- **GIVEN** the player has 320 total points and a best streak of 6
- **WHEN** the page is reloaded
- **THEN** the player still has 320 total points and a best streak of 6

#### Scenario: First visit
- **GIVEN** the browser has no saved progress
- **WHEN** the player opens the app
- **THEN** the player has 0 total points, a best streak of 0, and is level 1

### Requirement: Progress is updated only when a round finishes
When the player continues after the last question of a round, the system SHALL add the round's points to the total points and SHALL raise the best streak ever if the round's best streak is higher. Progress SHALL NOT change at any other moment.

#### Scenario: Finishing a round adds its points
- **GIVEN** the player has 100 total points and a best streak of 4
- **WHEN** the player finishes a round that earned 115 points with a best streak of 6
- **THEN** the player has 215 total points and a best streak of 6

#### Scenario: Lower streak keeps the record
- **GIVEN** the player's best streak ever is 8
- **WHEN** the player finishes a round whose best streak is 5
- **THEN** the best streak ever is still 8

#### Scenario: Reloading mid-round adds nothing
- **GIVEN** the player has 100 total points and has earned 45 points so far in a round in progress
- **WHEN** the page is reloaded before the round finishes
- **THEN** the player still has 100 total points

#### Scenario: Failed generation adds nothing
- **GIVEN** the player has 100 total points
- **WHEN** a round fails to start because generation failed
- **THEN** the player still has 100 total points

### Requirement: Unreadable saved progress starts fresh
If the saved progress is missing, unreadable or not in a known format, the system SHALL treat the player as new (0 total points, best streak 0, level 1) and SHALL keep working. Values that are not whole numbers of zero or more SHALL count as unreadable.

#### Scenario: Corrupted saved data
- **GIVEN** the saved progress in the browser is not valid data
- **WHEN** the player opens the app
- **THEN** the player has 0 total points and is level 1
- **AND** the app works normally

#### Scenario: Invalid values
- **GIVEN** the saved progress says the total points are -50
- **WHEN** the player opens the app
- **THEN** the player has 0 total points and is level 1

#### Scenario: Fresh start is saved after the next round
- **GIVEN** the saved progress was unreadable and the player started fresh
- **WHEN** the player finishes a round that earned 60 points
- **THEN** the player has 60 total points after a reload
