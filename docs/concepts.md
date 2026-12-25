# How the graph represents knowledge

A topic answers two questions. What do we currently think? How did we get
there? The first takes a single lookup. The second may lead through several
revisions and back to the original evidence.

## The four concepts

| Concept | Purpose | Example |
| --- | --- | --- |
| Entity | Identifies a subject you want to learn about. | The External Memory project itself |
| Topic | Groups what you know about one aspect of that subject. | Purpose |
| Revision | Records an observation or reasoning and the resulting conclusion. | A decision to preserve conclusions that conversation summaries might omit |
| Source | Points to material you can consult again. | The commit that introduced revision history for conclusions |

## How a conclusion changes

Suppose we ask why we built External Memory. At first, we want to recover
decisions that disappear from conversation summaries. Later, we also want
to explain why we changed our minds.

| Revision | What we learned (`content`) | Current understanding at that point (`conclusion`) |
| --- | --- | --- |
| 1 | Conversation summaries can omit decisions we need later. | Store each topic's current conclusion in a knowledge graph. |
| 2 | A conclusion alone doesn't explain why we changed our minds. | Store each topic's current conclusion in the graph and keep the reasoning behind each revision. |

If the second conclusion only said “Keep the reasoning behind each revision,”
a reader would have to dig through history to learn the original purpose.
By carrying forward what still holds, we can answer the question from the
current revision alone.

```text
External Memory → Purpose → Revision 2 → Revision 1
```

The entity and topic keep their identities. The topic points to revision 2,
which links back to revision 1. Each revision keeps the conclusion held at
the time, even when later evidence changes it.

**Current** means the understanding the topic points to. It may be years
old. The graph doesn't monitor sources or decide when to reconsider a
conclusion. A person or agent does that work and records a new revision.

## Where sources belong

A source belongs to exactly one entity, topic, or revision. Each can have
many sources. Choose the owner based on what the reference helps explain.

- Link the repository to the **External Memory** entity.
- Link the project README to the **Purpose** topic.
- Link the commit that moved conclusions into revisions to **revision 2**.

A source records where to look. The consumer interprets the reference and
checks what the evidence supports. If a document disappears, its associated
conclusion and reasoning remain readable, though verification may be harder.

See [Usage](usage.md) to record and retrieve these examples.
