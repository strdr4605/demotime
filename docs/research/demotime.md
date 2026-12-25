You're right. I overengineered it and turned a brainstorming seed into a full product specification. Here's a concise version that leaves room for other agents to think independently.

# DemoTime — Idea for brainstorming

## Problem

I am building a software factory where AI agents increasingly handle software implementation. As a technical lead, I don't have the time or desire to investigate every implementation detail of every feature.

However, when demo time comes, I need to present these features to stakeholders. I may understand the requirements and general architecture but not all the nuances, business rules, edge cases, limitations, or decisions made during implementation.

The knowledge exists in the codebase, tests, specifications, and agent conversations, but it is not easily accessible during a live demonstration.

This creates a knowledge gap between the agents building the software and the humans responsible for it.

## Proposed solution

A framework called **DemoTime** that adds a contextual documentation layer on top of a running web application.

When DemoTime is enabled, I should be able to:

- Hover over or right-click a UI element to see contextual explanations, business rules, decisions, edge cases, and known limitations.
- Follow step-by-step feature walkthroughs with presenter notes.
- Understand why something behaves a particular way without reading its implementation.
- Answer stakeholder questions during a live demonstration.

Think of it as a combination of Figma annotations, browser DevTools, E2E specifications, and PowerPoint Presenter View.

The documentation should live in the project repository, versioned alongside the implementation but separated from production application code — similar to E2E specs.

AI agents should generate and maintain this documentation as part of their existing development workflow, rather than requiring humans to prepare it before every demo.

## Broader opportunity

The same framework could become useful beyond stakeholder demonstrations.

For example, designers could work directly with the running application and coding agents instead of maintaining separate representations of implemented screens in Figma.

Design decisions, interaction specifications, business rules, and contextual documentation could live directly in the codebase and be visualized on top of the actual application.

The application becomes the canvas, and the repository becomes the source of truth.

The intention is not necessarily to replace Figma for creative exploration, but to reduce the duplication between design documentation and implemented software.

## Expected deliverable

Not just a collection of agent skills, but a complete open-source setup:

- A framework for defining contextual annotations and feature walkthroughs.
- A browser overlay for rendering them.
- Installation and configuration tooling.
- Agent skills for generating, updating, and validating documentation.
- Integration into existing agentic development workflows.

The framework should ideally be local-first, Git-native, framework-independent, and require no production runtime dependencies.

The exact architecture and specification format are open for discussion.

## Personal objectives

I want to dogfood this idea in my current work project, validate it during real development cycles and stakeholder demonstrations, and improve it based on actual experience.

After validation, I want to publish an open-source repository and a technical blog post.

The motivation is not monetization, but solving a real engineering problem, contributing to the community, gaining professional recognition, and networking with people exploring AI-native software development.

Projects such as Caveman and Matt Pocock's skills are inspiration for distribution and community adoption, although DemoTime should provide a complete framework rather than skills alone.

## Open questions for brainstorming

- Has someone already built this or something sufficiently similar?
- Is this a meaningful problem in AI-native software development?
- Can existing open-source tools be combined instead of building everything from scratch?
- What is the simplest technical architecture?
- How should annotations be attached to UI elements reliably?
- How can agents maintain accurate documentation without introducing significant overhead or documentation drift?
- How should this integrate into existing development and testing workflows?
- Could it meaningfully improve collaboration between designers, engineers, and product managers?
- What is the smallest useful implementation I can dogfood at work?
- What are the fundamental flaws or risks in this idea?

## Instructions for brainstorming agents

Challenge the idea rather than simply agreeing with it. Investigate existing solutions, propose alternatives, identify weaknesses, and help find the simplest useful implementation.

Do not prematurely commit to a particular architecture, technology stack, or specification format. Keep the discussion grounded in the original problem and practical adoption.

Make the brainstorming brief more conciseSeparate core idea from future vision
