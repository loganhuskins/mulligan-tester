# Mulligan

**Run** means one saved practice session with its list, settings, hands and decisions.

**Hand** means a single matchup, position and board state. Each mulligan produces another offer for that hand.

**Offer** means the seven cards shown for a decision at a particular hand size.

**Seed** means the case-sensitive input to the dealer. A replay uses the saved offers.

## Inherited vocabulary

**Template**:
This repository: the shared starting point that Apps are generated from.
_Avoid_: Boilerplate, starter, scaffold

**App**:
A repository generated from the Template that deploys on its own. A Server App also owns its own database.
_Avoid_: Project, service, instance

**Profile**:
The shape an App takes at setup, Static or Server; chosen once and never changed. A Static App is a prerendered site with no runtime backend; a Server App is the Template as it stands, with a database and a container image.
_Avoid_: Mode, flavour, variant, template

**Example feature**:
The small demo inside the Template that proves the stack works end to end and that every App removes.
_Avoid_: Sample app, demo feature

**Task**:
The Example feature's one domain object: an item on a to-do list that is either open or done.
_Avoid_: Todo, item, bookmark

**Integration checkout**:
The main clone of a repository, kept on `main`, where finished work is integrated; feature work happens in worktrees instead.
_Avoid_: Main worktree, primary checkout

**Release**:
A versioned, published image of a Server App (a Static App has no Releases), with a semver tag and release notes. Publishing a Release makes a version available; it never runs it, so a Release is not a deploy.
