---
title: UC4Me
tagline: “You See for Me”
summary: "UC4Me, a talking assistant for people with visual impairments: a Raspberry Pi that spots objects and a vision-language model that answers questions in Portuguese."
meta: Final degree project, Polytechnic of Leiria, 2025
team: Built together with Simão Antunes
stack: [Python, Raspberry Pi 4, YOLO11n, OpenCV, Flask, Ollama, Qwen2.5-VL]
---

UC4Me is a **talking assistant for people with visual impairments**. Press a key and it takes a photo, works out what is in front of you and says it out loud, in European Portuguese.

#### How it works

<div class="relay">
  <div class="relay-stop">
    <img src="/uc4me-pi.webp" alt="" width="120" height="96" fetchpriority="low" />
    <strong>The Raspberry Pi</strong>
    <span>Camera, microphone and headphones. Spots everyday objects by itself with YOLO11n.</span>
  </div>
  <div class="relay-road"><span>photo + question</span><span>answer</span></div>
  <div class="relay-stop">
    <img src="/uc4me-server.webp" alt="" width="120" height="96" fetchpriority="low" />
    <strong>The server</strong>
    <span>Flask and Ollama, running Qwen2.5-VL. Describes the whole scene.</span>
  </div>
</div>

You choose how closely it looks:

1. **Quick look:** the Pi names and counts the objects around you.
2. **Full description:** the server describes the scene.
3. **Ask about it:** take a photo and ask your own question out loud.
4. **Keep asking:** follow-up questions about the same photo. It remembers the last ten messages.

#### Picking the eyes

We wanted the quick look to take under two seconds on the Pi, so we ran three detectors ten times each on the same photo:

<table>
  <thead><tr><th>Model</th><th>Time</th><th>Found</th><th>Sure</th></tr></thead>
  <tbody>
    <tr><td>YOLOv5nu</td><td>1.08 s</td><td>5</td><td>53%</td></tr>
    <tr><td>YOLOv8n</td><td>1.16 s</td><td>10</td><td>47%</td></tr>
    <tr class="chosen"><td>YOLO11n</td><td>1.09 s</td><td>7</td><td>57%</td></tr>
  </tbody>
</table>

YOLOv8n found the most objects, but one of them was a microwave. We were in a computer lab. **YOLO11n** was nearly the fastest and the surest of the three, so it won.

For the server we compared LLaVA, Gemma and Qwen on photos of ourselves. All three understood this one:

<figure>
  <img src="/uc4me-test.webp" alt="João and Simão giving a thumbs up in the computer lab" width="640" height="480" fetchpriority="low" />
  <figcaption>Serious scientific testing</figcaption>
</figure>

None of them recognised a rude gesture, which we also tested. For science.

#### Monsters we fought

- **One person became “they”.** Translating answers from English turned “they” into “eles”, so one person sounded like a group. We stopped translating the answers and had the model reply in European Portuguese directly.
- **The camera lived in the past.** The first frames from a USB camera on the Pi came out old or glitchy. Now it throws away 50 before taking the real photo.
- **The first look was always slow.** The model warms up on a blank image at startup, so the user never waits for it.
- **Guessing is dangerous.** For someone who can't check, a wrong answer is worse than a dull one. We set the model's temperature to 0.2 to keep it steady.

#### Where it stands

It's a working prototype, tested in the lab and not yet with the people it was made for. Next on the list: teaching it crossings and lifts, and adding GPS or distance sensors.
