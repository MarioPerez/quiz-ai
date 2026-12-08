# Spec Delta

## ADDED Requirements

### Requirement: Answer feedback announces when the streak bonus is gained
When a correct answer earns more points than the correct answer just before it, the feedback SHALL show "Streak bonus! Correct answers are now worth +N.", where N is the points that answer earned under the active scoring rule. Otherwise no "streak bonus" message SHALL be shown.

#### Scenario: Gaining the streak bonus
- **GIVEN** the player answered the first 2 questions of the round correctly
- **WHEN** the player answers the 3rd question correctly
- **THEN** the feedback shows "Streak bonus! Correct answers are now worth +15."

#### Scenario: Keeping the streak bonus
- **GIVEN** the player answered the first 3 questions of the round correctly
- **WHEN** the player answers the 4th question correctly
- **THEN** the feedback shows "+15"
- **AND** no streak message is shown

#### Scenario: Correct answer without a bonus
- **GIVEN** a round has just started
- **WHEN** the player answers the first question correctly
- **THEN** the feedback shows "+10"
- **AND** no streak message is shown

#### Scenario: Gaining the streak bonus on the last question
- **GIVEN** the player answered question 7 wrongly and questions 8 and 9 correctly
- **WHEN** the player answers the 10th question correctly
- **THEN** the feedback shows "Streak bonus! Correct answers are now worth +15."

#### Scenario: Regaining the streak bonus
- **GIVEN** the player answered questions 1 to 3 correctly, question 4 wrongly, and questions 5 and 6 correctly
- **WHEN** the player answers question 7 correctly
- **THEN** the feedback shows "Streak bonus! Correct answers are now worth +15."

### Requirement: Answer feedback announces when the streak bonus is lost
When a wrong answer follows a correct answer that earned more points than the next correct answer is now worth, the feedback SHALL show "Streak lost. The next correct answer is worth +N.", where N is that new value under the active scoring rule. The message SHALL NOT be shown on the last question of the round. Otherwise no "streak lost" message SHALL be shown.

#### Scenario: Losing the streak bonus
- **GIVEN** the player answered the first 4 questions of the round correctly
- **WHEN** the player answers the 5th question wrongly
- **THEN** the feedback shows "Streak lost. The next correct answer is worth +10."

#### Scenario: Breaking a streak that had no bonus
- **GIVEN** the player answered the first 2 questions of the round correctly
- **WHEN** the player answers the 3rd question wrongly
- **THEN** no streak message is shown

#### Scenario: Losing the streak bonus on the last question
- **GIVEN** the player answered questions 1 to 9 of the round correctly
- **WHEN** the player answers the 10th question wrongly
- **THEN** no streak message is shown
