# scoring Specification

## Purpose

Defines how a round's answers turn into points and a streak, and how a player's total points turn into a level. These rules are deterministic and never decided by the AI.

## Requirements

### Requirement: Each answer earns points by the streak bonus rule
A correct answer SHALL earn 10 points. A correct answer that makes the current streak 3 or more SHALL earn 15 points instead. A wrong answer SHALL earn 0 points. Points SHALL never be negative and SHALL never be taken away.

#### Scenario: First correct answer
- **GIVEN** a round has just started
- **WHEN** the player answers the first question correctly
- **THEN** the answer earns 10 points

#### Scenario: Third correct answer in a row
- **GIVEN** the player answered the first 2 questions of the round correctly
- **WHEN** the player answers the 3rd question correctly
- **THEN** the answer earns 15 points

#### Scenario: Long streak keeps a flat bonus
- **GIVEN** the player answered the first 7 questions of the round correctly
- **WHEN** the player answers the 8th question correctly
- **THEN** the answer earns 15 points

#### Scenario: Wrong answer
- **GIVEN** the player answered the first 5 questions of the round correctly
- **WHEN** the player answers the 6th question wrongly
- **THEN** the answer earns 0 points
- **AND** the round's points so far stay as they were

### Requirement: The streak counts correct answers in a row within a round
The current streak SHALL be the number of correct answers in a row ending with the latest answer. A wrong answer SHALL reset it to 0. Every round SHALL start with a streak of 0, whatever happened in earlier rounds. The round's best streak SHALL be the highest current streak reached during the round.

#### Scenario: Streak grows
- **GIVEN** the player answered questions 1 to 3 correctly
- **WHEN** the player answers question 4 correctly
- **THEN** the current streak is 4

#### Scenario: Wrong answer resets the streak
- **GIVEN** the current streak is 4
- **WHEN** the player answers the next question wrongly
- **THEN** the current streak is 0
- **AND** the round's best streak is still 4

#### Scenario: New round starts from zero
- **GIVEN** the previous round ended with a current streak of 6
- **WHEN** a new round starts
- **THEN** the current streak is 0

### Requirement: Round points are the sum of the answers' points
The points of a round SHALL be the sum of the points earned by its answers. A full round of 10 questions SHALL earn between 0 and 140 points.

#### Scenario: Round with one early miss
- **GIVEN** a round of 10 questions
- **WHEN** the player's answers are correct, correct, correct, wrong, then 6 correct
- **THEN** the round earns 115 points
- **AND** the round's best streak is 6

#### Scenario: Perfect round
- **GIVEN** a round of 10 questions
- **WHEN** the player answers all 10 correctly
- **THEN** the round earns 140 points
- **AND** the round's best streak is 10

#### Scenario: No correct answers
- **GIVEN** a round of 10 questions
- **WHEN** the player answers all 10 wrongly
- **THEN** the round earns 0 points
- **AND** the round's best streak is 0

### Requirement: Points depend only on the answers and the answer key
Points and streaks SHALL be computed only from the player's answers and each question's correct option. The AI SHALL NOT decide or adjust them, and the question source (live generation or local bank) SHALL NOT change them.

#### Scenario: Same answers, different source
- **GIVEN** a round from live generation and a round from the local bank
- **WHEN** the player gets the same answers right and wrong in the same order in both
- **THEN** both rounds earn the same points and the same best streak

### Requirement: Level follows a growing curve over total points
The player's level SHALL be derived from their total points. Every player SHALL start at level 1 with 0 points. Going from level n to level n+1 SHALL take 100 + 50 x (n - 1) points, so level 2 starts at 100, level 3 at 250, level 4 at 450 and level 5 at 700. There SHALL be no top level.

#### Scenario: New player
- **GIVEN** a player with 0 total points
- **WHEN** their level is shown
- **THEN** the level is 1

#### Scenario: Just below a threshold
- **GIVEN** a player with 249 total points
- **WHEN** their level is shown
- **THEN** the level is 2

#### Scenario: Exactly on a threshold
- **GIVEN** a player with 250 total points
- **WHEN** their level is shown
- **THEN** the level is 3

#### Scenario: High level with no cap
- **GIVEN** a player with 2700 total points
- **WHEN** their level is shown
- **THEN** the level is 10

### Requirement: Progress toward the next level is known
For any total, the system SHALL know the points at which the next level starts, so the player can see how far they are from it.

#### Scenario: Progress within level 3
- **GIVEN** a player with 320 total points
- **WHEN** their progress is shown
- **THEN** the level is 3
- **AND** the next level starts at 450 points

### Requirement: The value of the next correct answer is known
For any answers given so far in a round, the system SHALL know how many points the next answer would earn if it were correct, under the active scoring rule. That value SHALL equal the points the answer actually earns when it is answered correctly.

#### Scenario: Before the streak bonus
- **GIVEN** the player answered the first question of the round correctly
- **WHEN** the system computes the value of the next correct answer
- **THEN** the value is 10

#### Scenario: Next correct answer reaches the bonus
- **GIVEN** the player answered the first 2 questions of the round correctly
- **WHEN** the system computes the value of the next correct answer
- **THEN** the value is 15

#### Scenario: After a wrong answer
- **GIVEN** the player answered the first 4 questions correctly and the 5th wrongly
- **WHEN** the system computes the value of the next correct answer
- **THEN** the value is 10

#### Scenario: At the start of a round
- **GIVEN** a round has just started and no question was answered
- **WHEN** the system computes the value of the next correct answer
- **THEN** the value is 10
