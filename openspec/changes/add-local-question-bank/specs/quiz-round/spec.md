# Spec Delta

## MODIFIED Requirements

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
