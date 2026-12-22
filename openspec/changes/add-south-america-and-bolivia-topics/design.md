# Design

## Context

See proposal.md for motivation. The build procedure, scripts and integrity test already exist. This design only settles the content decisions that the procedure leaves open.

## Goals / Non-Goals

**Goals:**
- Questions whose answers are stable and have one undisputed correct option.

**Non-Goals:**
- Improving the build procedure or its scripts.

## Decisions

### 1. Bolivia is time-bound, with `coverage: "hasta 2009"`

The integrity test requires the topic name to contain the `coverage` text and rejects words such as "último" or "actual" in the questions. The 2009 constitution is a clear end point and leaves out recent, disputed events. *Alternative: "1825–2009".* It would exclude Tiwanaku, colonial Potosí and the independence war.

### 2. Geography is not time-bound, with `coverage: null`

Rivers, mountains, borders and capitals are stable enough. Questions about populations, rankings that change, or officeholders are not allowed. *Alternative: state a year in the name.* It adds noise for the player and little protection.

### 3. Avoid disputed facts

Skip a question when reputable sources disagree or when it depends on a definition, for example the exact length of the Amazon. For Bolivia's capital, ask only with precise wording: Sucre is the constitutional capital, and La Paz is the seat of government.

### 4. Start from 30 candidates per topic

This matches the README and leaves room for drops above the minimum of 20.

### 5. Developer review for Bolivia only

The independent check uses the same model, so it misses shared mistakes. The developer reads the kept questions as a table with the answers and explanations. Rejected questions are removed or corrected. A corrected key must also be answered again independently, so that its `check` record stays true.

## Risks / Trade-offs

- [The same model writes and checks the questions] → Developer review for Bolivia and the content rules above. The remaining risk is accepted for geography.
- [Bolivian history can be politically sensitive] → Ask about dates, people, places and events, not about interpretations.
- [The merge script adds a topic to `topics.json` before the review] → Nothing is committed until the review is done.
