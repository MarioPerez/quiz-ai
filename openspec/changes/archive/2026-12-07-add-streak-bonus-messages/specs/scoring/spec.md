# Spec Delta

## ADDED Requirements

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
