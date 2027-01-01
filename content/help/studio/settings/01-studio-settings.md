---
title: Studio settings
description: Your studio's profile, time zone, booking rules, waiver, payments and tax
order: 1
---

# Studio settings

**Settings** in the sidebar has several tabs. This article covers **Studio**. For the others, see **Booking page settings**, **Add booking to your website** and **Plan & billing**. Only **Admin** can open Settings.

The Studio tab is a set of cards with a list of them on the left — click a name to jump to it. **Each card saves on its own**: its **Save** button lights up once you change something in that card, and **Discard** puts it back. Saving one card never saves half-finished edits in another.

## Studio profile

Your studio name, a description (shown on your booking page), contact email and phone, and your **business address**, which appears on receipts.

## Region & time zone

**Time zone** is the most important setting in your studio. Class times, pass expiry and the times in every email all use it. Start typing a city (e.g. "Brisbane") and pick from the list — your computer's own zone is suggested first.

If your studio has no time zone, a yellow banner appears at the top of Settings with a one-click **Set to …** button for your computer's zone.

**Locale** controls how dates and numbers are formatted on receipts and emails (e.g. `en-AU`).

**Country** and **Currency** are shown with a lock — they're set when you sign up, because tax rules, prices and your Stripe payout account all depend on them. Contact CalaStudio support if one is wrong.

## Booking policy

Studio-wide defaults that every session uses unless it sets its own:

- **Cancellation window (hours)** — members can cancel free of charge up to this many hours before a class
- **Booking closes (hours before)** — members can't book a class starting sooner than this
- **Book up to (days ahead)** — how far ahead members can book
- **Offer freed spots to the waitlist** — how close to the class a freed spot is still offered to people waiting: anywhere from right up to the start to 3 hours before. After that nobody is told, and the spot is left for walk-ins. It starts at 30 minutes before. A member who is offered a spot can claim it even after **Booking closes**
- **Book the next person on the waitlist automatically** — off to start with. When it's on, a freed spot books in whoever joined the waitlist first, using their pass or membership, and tells them by email and phone notification. Cards are never charged. Someone without a suitable pass is offered the spot to claim instead
  - **Book automatically** sets when this stops. The usual choice is **Until free cancellation ends**, so nobody is booked into a class they can't still cancel for free. After that, people are offered spots and claim them
  - It applies to everyone already waiting, not only people who join after you turn it on
- **Late cancellations forfeit the pass credit** — whether a member who cancels after the window has closed loses the credit

See **Sessions → Cancellation policy** for how these combine with a session's own settings.

## Guests

Whether members can bring guests, how many, and the credits each guest uses. A class or a pass can have its own setting. See **Members → Guest bookings**.

## Member types

Used for discounts. Set the age a member counts as a **child** (under 16 to start with) and as a **senior** (65 and over to start with). A member's type follows their date of birth, so it changes by itself on their birthday.

Students and concession card holders are set by you, on the member's page under **Edit details**. A type you set always wins over their date of birth.

## Discount rounding

Rounds the prices your discounts work out, for example to the nearest dollar. Normal prices, and discounts with a set price, are never rounded. See **Pricing → Discounts**.

## Pass reminders

Emails members whose passes are about to expire with classes still on them. Choose up to three reminders, in days before expiry. They go out at 9am. Single-class passes are left out. Leave every box empty to turn reminders off.

## Member notifications

Notifications on members' phones, for members who turn them on. Emails are still sent as well.

- **Let members turn on notifications:** the main switch for your studio
- **App reminder:** how long before a class the reminder goes. A class can have its own time
- **Offer the next class after each class:** 10 minutes after a class ends, members are offered the next one with a **Book it** button, if it has space and they aren't already booked

## Emails to you

CalaStudio emails your studio's **contact email** (set under **Studio profile**) when a member does something. Each email has its own switch, and all of them start switched on:

- **A new member signs up:** someone creates an account on your booking page
- **A pass or membership is bought:** a member buys one online
- **A member books a class:** with a pass, by card or for free
- **A booking or membership is cancelled:** a member cancels a booking or their membership

These are only sent for things members do themselves. When you add a member, make a booking or cancel a class, you won't get an email. You'll always get an email when a membership ends because its payments failed, even with the switch off. If you have no contact email, none of these are sent.

Getting too many? Turn off new sign-ups and purchases first. Both also appear in the activity feed on your dashboard. Cancellations are also safe to turn off: when a spot opens up, the next person on the waitlist is offered it automatically.

Click **Save** on the card after changing a switch.

## Member Home animations

Small yoga animations under the greeting on each member's Home page, like a dog doing downward dog or a headstand that doesn't quite work out. Tap any of them in the card to see it.

- There's a new one each day, and **everyone sees the same one**, so it's something to chat about before class. It takes more than five weeks to get through them all. A few poses named after legends have a one-line story underneath.
- It plays by itself the first time a member opens Home that day, then stays there for them to tap and play again. The sun salutation and the dancer keep going until they’re tapped.
- **Every 100 classes**, a member gets their own instead: the headstand finally holds, with confetti.
- None play while the Christmas or New Year greeting is showing.
- If a member's phone is set to reduce motion, they see a still picture instead.

They're switched on to start with. To stop them, turn off **Show animations to members** and click **Save**.

## Liability waiver

Your studio's own waiver, separate from CalaStudio's platform terms.

- **Members must accept the waiver before their first booking** — turn this off if you don't use a waiver. Saved with the card's **Save** button.
- **Waiver wording** — the text members agree to. The tag above it shows which version is live (e.g. **Version 2 live**).

Changing the wording is a deliberate step: edit the text, then click **Publish version N**. Publishing creates a new version, and **every member is asked to accept it again before their next booking**. Until they do, their row on a class roster shows the waiver as **Outdated**. **Discard wording changes** puts the text back without publishing.

## Payments

Shows whether Stripe is connected, with the last four characters of your account ID. If it isn't connected yet, click **Connect with Stripe** — see **Payments → Connecting Stripe**.

## Tax (GST)

Turn tax on, name it, add your ABN or tax number, and manage your rates. See **Payments → Tax on receipts** for the full walkthrough.
