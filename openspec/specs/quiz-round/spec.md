# quiz-round Specification

## Purpose

Lets a single player play one quiz round: choose a topic, answer 10 validated questions one at a time with immediate feedback and an explanation, and see how many they got right.

## Requirements

### Requirement: Player starts a round from a topic
The home screen SHALL offer a way to choose a topic and a start action. When the source is live generation, the player SHALL type a topic. When the source is the local bank, the player SHALL pick one of the bank topics from a list and SHALL NOT be able to type a topic. Starting with a valid topic SHALL begin preparing the round.

#### Scenario: Starting a round
- **GIVEN** the player is on the home screen and the source is live generation
- **WHEN** the player enters "Volcanoes" and starts the round
- **THEN** the system begins generating questions for "Volcanoes"
- **AND** the loading state is shown

#### Scenario: Starting a round from the bank topic list
- **GIVEN** the player is on the home screen and the source is the local bank
- **WHEN** the player picks "Sistema Solar" from the topic list and starts the round
- **THEN** the system begins preparing a round for "Sistema Solar"
- **AND** the loading state is shown

#### Scenario: No free-text topic in local mode
- **GIVEN** the source is the local bank
- **WHEN** the player is on the home screen
- **THEN** the player sees the list of bank topics
- **AND** no free-text topic field is offered

### Requirement: Loading state shows progress
While questions are being generated and validated, the system SHALL show a loading state that tells the player which stage is in progress (generating or verifying) and SHALL prevent starting a second round at the same time.

#### Scenario: Waiting for questions
- **GIVEN** the player started a round
- **WHEN** generation and validation are still running
- **THEN** the player sees which stage is in progress
- **AND** the start action is unavailable

### Requirement: Questions are shown one at a time
Once a round is delivered, the system SHALL show one question at a time with its 4 options and its position in the round (for example "Question 3 of 10").

#### Scenario: First question appears
- **GIVEN** a round of 10 questions was delivered
- **WHEN** the round begins
- **THEN** the player sees question 1 with its 4 options and "Question 1 of 10"
- **AND** no explanation or correct answer is visible yet

### Requirement: Answering gives immediate feedback with an explanation
When the player selects an option, the system SHALL immediately show whether the answer was correct, identify the correct option, and show the question's explanation.

#### Scenario: Correct answer
- **GIVEN** the player is on a question whose correct option is "Mauna Loa"
- **WHEN** the player selects "Mauna Loa"
- **THEN** the system marks the answer as correct
- **AND** shows the explanation

#### Scenario: Wrong answer
- **GIVEN** the player is on a question whose correct option is "Mauna Loa"
- **WHEN** the player selects "Etna"
- **THEN** the system marks "Etna" as incorrect
- **AND** highlights "Mauna Loa" as the correct option
- **AND** shows the explanation

### Requirement: An answer cannot be changed once given
After the player selects an option, the system SHALL lock that question so no other option can be selected.

#### Scenario: Trying to change the answer
- **GIVEN** the player already selected "Etna" on the current question
- **WHEN** the player selects "Mauna Loa"
- **THEN** the recorded answer remains "Etna"
- **AND** the feedback does not change

### Requirement: Player advances only after answering
The action to move to the next question SHALL be available only after the current question has been answered. Questions SHALL NOT be skipped.

#### Scenario: Next before answering
- **GIVEN** the player has not answered the current question
- **WHEN** the player looks for a way to continue
- **THEN** no action to move to the next question is available

#### Scenario: Next after answering
- **GIVEN** the player answered question 4
- **WHEN** the player chooses to continue
- **THEN** question 5 is shown with "Question 5 of 10"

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

### Requirement: Failed generation shows a recoverable message
When generation ends without a round, the system SHALL show a message for the outcome and a way to recover. "Topic refused" SHALL ask the player to choose a different topic. Every other outcome SHALL offer a retry with the same topic.

#### Scenario: Not enough valid questions
- **GIVEN** the player started a round about "Volcanoes"
- **WHEN** generation ends with "not enough valid questions"
- **THEN** the player sees a message that the quiz could not be prepared
- **AND** a retry action that starts generation again for "Volcanoes"

#### Scenario: AI unavailable or timed out
- **GIVEN** the player started a round
- **WHEN** generation ends with "AI unavailable" or "timed out"
- **THEN** the player sees an error message and a retry action

#### Scenario: Topic refused
- **GIVEN** the player started a round
- **WHEN** generation ends with "topic refused"
- **THEN** the player sees a message asking for a different topic
- **AND** returns to the topic field

### Requirement: Reloading discards the round in progress
A round in progress SHALL NOT survive a page reload. After a reload the player SHALL be on the home screen.

#### Scenario: Reload mid-round
- **GIVEN** the player is on question 6 of a round
- **WHEN** the page is reloaded
- **THEN** the home screen with the topic field is shown
- **AND** the previous round is not resumed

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
