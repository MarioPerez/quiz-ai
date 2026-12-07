# Spec Delta

## MODIFIED Requirements

### Requirement: Round ends with a correct-answer count
After the 10th question is answered and the player continues, the system SHALL show a summary with the correct answers out of 10, the correct and wrong counts, the round's points and best streak, the player's level and progress toward the next level, the best streak ever, and an action to play a new round. If the round raised the level, the summary SHALL also show a level-up notice.

#### Scenario: Finishing the round
- **GIVEN** the player answered all 10 questions, 7 of them correctly
- **WHEN** the player continues after the 10th question
- **THEN** the summary shows "7/10 correct"
- **AND** shows 7 correct and 3 wrong answers
- **AND** offers an action to start a new round

#### Scenario: Summary shows points, streaks and level progress
- **GIVEN** the player had 205 total points and a best streak ever of 6 before the round
- **WHEN** the player finishes a round that earned 115 points with a best streak of 6
- **THEN** the summary shows 115 points earned and a round best streak of 6
- **AND** shows level 3 with 320 of the 450 points needed for level 4
- **AND** shows a best streak ever of 6

#### Scenario: Level-up notice
- **GIVEN** the player had 200 total points (level 2) before the round
- **WHEN** the player finishes a round that earned 115 points
- **THEN** the summary shows a level-up notice for level 3

#### Scenario: No level-up notice
- **GIVEN** the player had 300 total points (level 3) before the round
- **WHEN** the player finishes a round that earned 60 points
- **THEN** the summary shows level 3
- **AND** no level-up notice is shown

#### Scenario: Starting a new round from the summary
- **GIVEN** the player is on the summary
- **WHEN** the player chooses to play a new round
- **THEN** the home screen with the topic field is shown

## ADDED Requirements

### Requirement: Round shows running counts, points and streak
While a round is being played, the system SHALL show the number of correct answers, the number of wrong answers, the points earned so far in the round, and the current streak. They SHALL update as soon as a question is answered, so correct plus wrong always equals the number of questions answered.

#### Scenario: Round start
- **GIVEN** a round was delivered
- **WHEN** the first question is shown
- **THEN** the player sees 0 correct, 0 wrong, 0 points and a streak of 0

#### Scenario: Counts after five answers
- **GIVEN** the player answered questions 1 to 4, all correctly
- **WHEN** the player answers question 5 wrongly
- **THEN** the player sees 4 correct, 1 wrong, 50 points and a streak of 0

### Requirement: Answer feedback shows the points earned
When the player answers a question, the feedback SHALL show the points that answer earned, together with the existing correct or incorrect feedback.

#### Scenario: Points for a streak answer
- **GIVEN** the player answered the first 2 questions of the round correctly
- **WHEN** the player answers the 3rd question correctly
- **THEN** the feedback shows the answer as correct and "+15"

#### Scenario: Points for a wrong answer
- **GIVEN** the player is on a question
- **WHEN** the player answers it wrongly
- **THEN** the feedback shows the answer as incorrect and "+0"
