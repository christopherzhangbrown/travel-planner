[![Review Assignment Due Date](https://classroom.github.com/assets/deadline-readme-button-22041afd0340ce965d47ae6ef1cefeee28c7c493a6346c4f15d667ab976d596c.svg)](https://classroom.github.com/a/hFtJy6BL)
# Sprint 9: Privacy and Pathfinding 2

### Task B: Property-Based Testing

#### Step 1: Decomposition
- P must start at the start location and end at the end location
- P must consist of points connected on the graph
- P must not contain cycles (means every node in P is unique)
- The cost of P should be minimized relative to the cost of all other paths that could be used to define a path between the starting point and end point.
#### Step 2: Subproperties as Predicates
*See code*

#### Step 3: Invoke the Predicates
I believe our code meets this definition of correctness

#### Step 4: What's Left?
Since the minimal cost of a path can't be efficiently calculated, we'll hardcode this subproperty into each test.

### Task C: Preserving Privacy (AI use: allowed for code only) 
How did actually implementing your design affect your thinking about the compromise you arrived at in the last sprint? Did you identify any new technical or non-technical concerns that you hadn’t considered before? Put your responses in your README. 

We made various compromises when actually implementing the data-access endpoint. 
1. We mocked the data and simulated the consent of real users since we didn’t have a bunch of real data to use for the endpoint.
2. We logged the audit to the console instead of storing it for quicker demonstration.
3. We didn’t implement control/auth on the endpoint to reduce friction for manual testing/demo
4. We only implemented 1 tier of access since we only wanted to focus on exporting data in one format instead of splitting it up into 3 tiers which would require different anonymization logic.

### For everyone: What does an “A” grade look like? (AI use: none)
Chris: I beleive that for an A all the main features works as intended wihtout many bugs. In addition the ui is very clear and if there are any specific design choice or any bugs, they should all be well documented. For a C, it would be the opposite of that, if some of the core features are missing, the ui is misleading or if there's no sign of documentation. 

Greg: Given your design proposal was approved, then it should outline the finished version of your product. Thus, this detailed plan should be referenced to determine the success of the project. The major drawback to this grading system is the amount of variance between outlines, but given that each group is working towards whatever they initially planned out, I think it would be the most objective criteria to measure a project against. I.e., an A would be given to projects that successfully implement all the features from their proposal.

### Supplemental Challenge (S_DIST/1340) (AI use: code only) 

### Design Choices

#### Errors/Bugs: task A doesn't work for the full 250 miles
#### Tests:
#### How To…

#### Team members and contributions (include cs logins):
czhan291: task a and task d
glazatin: task b and task c

#### Collaborators (cslogins of anyone you worked with on this project or generative AI): copilot
#### Total estimated time it took to complete project: 12 hours
#### Link to GitHub Repo:  
https://github.com/cs0320-f25/privacy-and-pathfinding-czhan291-glazatin
#### Link to asynchronous demo: 
