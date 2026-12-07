# question-bank Specification

## Purpose

Provides quiz rounds from a local bank of questions that were generated and fact-checked ahead of time, so the game is playable without making any AI request during play.

## Requirements

### Requirement: Question source is chosen by server configuration
The server SHALL use exactly one question source per run: the local bank or live Claude generation. The source SHALL be chosen by a server-side setting. When the setting is missing, the local bank SHALL be used. An unrecognized value SHALL fall back to the local bank.

#### Scenario: No setting
- **GIVEN** the question source setting is not set
- **WHEN** the player requests a round
- **THEN** the round is prepared from the local bank
- **AND** no AI request is made

#### Scenario: Live source selected
- **GIVEN** the question source setting selects live Claude generation
- **WHEN** the player requests a round
- **THEN** the round is generated live, as before this change

### Requirement: The app reports the active source and the bank topics
The system SHALL tell the browser which question source is active. When the source is the local bank, it SHALL also list the available bank topics by name. The list SHALL NOT include any question content or answer key.

#### Scenario: Local source
- **GIVEN** the local bank holds the topics "Sistema Solar", "Historia de la Copa del Mundo (1930–2022)" and "Linux"
- **WHEN** the browser asks for the active source
- **THEN** the answer says the source is local
- **AND** it lists exactly those three topic names

#### Scenario: Live source
- **GIVEN** live Claude generation is the active source
- **WHEN** the browser asks for the active source
- **THEN** the answer says the source is live
- **AND** it lists no topics

### Requirement: Only bank topics are accepted in local mode
In local mode, the system SHALL accept a round request only when the topic exactly matches a bank topic name. Any other topic SHALL be rejected as invalid input without preparing a round.

#### Scenario: Unknown topic
- **GIVEN** the source is the local bank
- **WHEN** a round is requested for the topic "Volcanes", which is not in the bank
- **THEN** the request is rejected as an invalid topic
- **AND** no round is prepared

### Requirement: A bank round draws 10 random questions from the topic
In local mode, each round SHALL use 10 distinct questions drawn at random from the chosen topic's bank questions. These questions SHALL pass through the same shape check, duplicate check, option shuffle and strict 10-question rule as live questions.

#### Scenario: Two rounds on the same topic
- **GIVEN** the topic "Linux" has 24 questions in the bank
- **WHEN** the player plays two rounds on "Linux"
- **THEN** each round has exactly 10 distinct questions
- **AND** the two rounds are not required to contain the same questions

#### Scenario: Too few valid bank questions
- **GIVEN** a bank topic has fewer than 10 questions that pass the shape check
- **WHEN** the player requests a round on that topic
- **THEN** the round does not start
- **AND** the outcome is "not enough valid questions"

### Requirement: Every bank question was fact-checked before it was stored
A question SHALL be stored in the bank only after an independent answer, given without seeing the key, matched its stated correct option. Each stored question SHALL record that it passed this check. In local mode the system SHALL serve only questions recorded as checked.

#### Scenario: Question without a passed check
- **GIVEN** a bank question is not recorded as having passed the fact check
- **WHEN** a round is prepared for its topic
- **THEN** that question is never shown to the player

### Requirement: The bank is checked automatically for malformed questions
The project's automated test run SHALL fail when any bank question fails the shape check, when two questions in the same topic are duplicates, or when a topic has fewer than 10 questions.

#### Scenario: Malformed question added by hand
- **GIVEN** a developer adds a bank question with only 3 options
- **WHEN** the automated tests run
- **THEN** the test run fails and names the topic and question

### Requirement: Time-sensitive topics are bounded to a stated period
A bank topic whose facts change over time SHALL state the period it covers in its name. Its questions SHALL NOT ask about "the latest", "the current" or "the most recent" state of anything.

#### Scenario: World Cup topic
- **GIVEN** the bank topic "Historia de la Copa del Mundo (1930–2022)"
- **WHEN** a round is played on it
- **THEN** every question is answerable from tournaments held between 1930 and 2022

### Requirement: Missing or unreadable bank fails safely
When the bank cannot be read, the round SHALL NOT start and the outcome SHALL be "AI unavailable". The player SHALL be able to retry.

#### Scenario: Bank file is corrupted
- **GIVEN** a topic's bank file is not valid data
- **WHEN** the player requests a round on that topic
- **THEN** the round does not start
- **AND** the player sees the service-unavailable message with a retry action
