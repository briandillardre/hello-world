/**
 * Mock-oral bank: what examiners actually ask on the Private Pilot (ASEL)
 * oral, as heard in published mock orals, recorded checkride orals and
 * examiner interviews, and in examiner-written articles (Dec 2026 research).
 *
 * The other banks already held nearly every recurring question, so this bank
 * carries what they lacked: how the practical test itself works (who is PIC,
 * busting or discontinuing, retests, what must be tested), the traps
 * examiners say catch applicants (the empty weight's source, an electronic
 * display "replacing" a failed gauge, the skipped fuel sample, the app's
 * number, clearing turns), and a few correlation chains in the shape
 * examiners run them.
 *
 * Every fact was checked against eCFR (version 2026-12-03), the FAA's HTML
 * AIM, FAA-S-ACS-6C (including its appendices), the PHAK (FAA-H-8083-25C),
 * the AFH (FAA-H-8083-3C) and the Aviation Weather Handbook. Airplane
 * numbers are never stated: they come from the POH/AFM.
 */
import type { Bank, Question, Ref } from '../types'

const cfr = (s: string): Ref => ({ k: 'cfr', s })
const aim = (p: string): Ref => ({ k: 'aim', p })
const ac = (id: string): Ref => ({ k: 'ac', id })
const acs = (code: string): Ref => ({ k: 'acs', code })
const phak = (ch: string): Ref => ({ k: 'hb', id: 'FAA-H-8083-25', ch })
const afh = (ch: string): Ref => ({ k: 'hb', id: 'FAA-H-8083-3', ch })
const awh = (ch: string): Ref => ({ k: 'hb', id: 'FAA-H-8083-28', ch })
const RMH: Ref = { k: 'hb', id: 'FAA-H-8083-2' }
const POH: Ref = { k: 'poh' }

const PHAK2 = phak('Ch 2 Aeronautical Decision-Making')
const PHAK5 = phak('Ch 5 Aerodynamics of Flight')
const PHAK10 = phak('Ch 10 Weight and Balance')
const PHAK11 = phak('Ch 11 Aircraft Performance')
const PHAK12 = phak('Ch 12 Weather Theory')
const PHAK16 = phak('Ch 16 Navigation')
const AFH1 = afh('Ch 1 Introduction to Flight Training')
const AFH2 = afh('Ch 2 Ground Operations')
const AFH6 = afh('Ch 6 Takeoffs and Departure Climbs')
const AFH10 = afh('Ch 10 Performance Maneuvers')
const AFH18 = afh('Ch 18 Emergency Procedures')

// ── How the practical test works ─────────────────────────────────────────
const theTest: Question[] = [
  {
    id: 'mo-who-is-pic',
    kind: 'oral',
    codes: ['PA.I.A.K2', 'PA.II.B.S2', 'RM.private-asel'],
    level: 2,
    q: 'On the checkride, who is pilot in command, and am I your passenger?',
    answer:
      "I am, unless we agree otherwise before the flight. Under 61.47 the examiner represents the FAA to watch me fly the test and is not PIC unless they agree, by prior arrangement with me, to act as PIC for the flight or part of it. So the decisions are mine: go or no-go, the preflight, staying legal, and stopping a maneuver that's going bad. 61.47(c) also says the passenger-carrying rules don't apply between the applicant and the examiner, which is why a student pilot, who can't carry passengers, can take the test with the examiner aboard. I still brief the examiner like anyone on board: who the PIC is, belts and harnesses, doors and exits, a sterile cockpit in the critical phases, and how we'll exchange the flight controls.",
    keyPoints: [
      'Applicant is PIC unless the examiner agrees in advance to act as PIC (61.47(b))',
      "The examiner observes for the FAA; the decisions are the applicant's",
      "Passenger-carrying limits don't apply between applicant and examiner (61.47(c))",
      'Briefs the examiner anyway: PIC, belts, doors, exits, sterile cockpit, control exchange',
    ],
    followUps: [
      'Your student certificate says no passengers. How can I ride along?',
      'I ask you to do something you think is unsafe. Now what?',
      'How will we exchange the flight controls?',
    ],
    refs: [cfr('61.47'), cfr('61.89'), cfr('91.3'), cfr('91.107'), acs('PA.II.B')],
  },
  {
    id: 'mo-bust-one-task',
    kind: 'oral',
    codes: ['PA.I.A.K1', 'RM.private-asel'],
    level: 2,
    q: "Say you don't meet the standard on the short-field landing today. What happens, and what are your choices?",
    answer:
      "Failing a task fails that area of operation, and failing any area fails the practical test (61.43(c)). The examiner issues a Notice of Disapproval that lists the area and task I failed and anything not yet tested. Either of us can end the test there. The examiner can keep going only if I agree, and I get credit for the areas I pass. To use that credit I have to pass the rest within the 60-day period after that date, bring the original notice and a properly completed, signed application, and before the retest get more training from an authorized instructor who finds me proficient, with that instructor's endorsement (61.43(f), 61.49). Miss the 60 days and the credit is gone.",
    keyPoints: [
      'One failed task fails the area and the test (61.43(c))',
      'Notice of Disapproval lists failed and untested areas',
      "Continuing only with the applicant's consent; credit for areas passed",
      'Finish within 60 days with the notice and a signed application (61.43(f))',
      'Retest needs more training and a new endorsement (61.49)',
    ],
    followUps: [
      'Would you keep going after a bust? Why or why not?',
      'Can the examiner let you try that landing again right away?',
      'What happens if the 60 days run out?',
    ],
    refs: [cfr('61.43'), cfr('61.49')],
  },
  {
    id: 'mo-weather-discontinue',
    kind: 'oral',
    codes: ['PA.I.A.K1', 'PA.I.C.R1', 'PA.I.D.R4', 'PA.I.H.K4'],
    level: 3,
    setup:
      "Your oral went well. By the time you preflight, the wind is 22 gusting 32 knots, 50° off the only runway, beyond your POH's demonstrated crosswind and your personal limit. You drove two hours and paid the examiner's fee.",
    q: "What do you do, and what happens to the work you've already done?",
    answer:
      "I tell the examiner I'm not flying today. That isn't a failure; it's the go/no-go judgment the test is looking for. 61.43(e) lets the examiner or the applicant discontinue a practical test because of weather, airworthiness or any other safety-of-flight concern. The examiner gives me a Letter of Discontinuance that lists the areas I passed, like the ground portion, and the time left to finish. If I pass the rest within the 60-day period after today and bring the letter and a signed application, I keep that credit (61.43(f)), and 61.39 adds a second clock: every remaining part must be done within 2 calendar months after the month the test began, or I retake the whole test. So I book the second half before I leave. Flying anyway to save the fee or the drive is exactly the external pressure the risk management elements are about, and the ACS lists failure to exercise risk management among the typical grounds for disqualification.",
    keyPoints: [
      'Says no-go; recognizes it is not a failure',
      'Either party may discontinue for weather or safety (61.43(e))',
      'Letter of Discontinuance lists areas passed and time left',
      'Finish within 60 days with the letter and a signed application (61.43(f))',
      'Whole test within 2 calendar months after the month it began (61.39(g)-(h))',
      'Names the external pressure: the fee, the drive, wanting to be done',
    ],
    followUps: [
      'Is the demonstrated crosswind in your POH a limitation?',
      "The examiner says, 'It's your call.' Does that change anything?",
      'What would have made you cancel before driving over?',
    ],
    refs: [cfr('61.43'), cfr('61.39'), cfr('91.3'), RMH, PHAK2],
  },
  {
    id: 'mo-discontinued-60-days',
    kind: 'mc',
    codes: ['PA.I.A.K1', 'RM.private-asel'],
    level: 2,
    q: 'Weather stopped your practical test on March 10, after you passed the ground portion. To keep credit for it, you must finish the rest of the test:',
    choices: [
      'Within the 60-day period after March 10, presenting the Letter of Discontinuance and a signed application',
      'By the end of the second calendar month after March 10',
      'Any time while your knowledge test report is still valid',
      'Within 60 days, but only after retaking the ground portion with a new endorsement',
    ],
    answer: 0,
    why: "61.43(f) gives credit for the areas passed only if you pass the remainder within the 60-day period after the date the test was discontinued and present the original letter of discontinuance (or notice of disapproval) and a properly completed, signed application. 61.39(g)-(h) adds a second clock: all remaining increments must be completed within 2 calendar months after the month the test began (by May 31 here) or the whole test is retaken, so here the 60 days, ending May 9, run out first. Additional training and endorsements apply only when additional training is required, as after a failure, and the knowledge test's 24-calendar-month window is a separate prerequisite.",
    refs: [cfr('61.43'), cfr('61.39')],
  },
  {
    id: 'mo-retest-after-disapproval',
    kind: 'mc',
    codes: ['PA.I.A.K1', 'RM.private-asel'],
    level: 2,
    q: 'After a Notice of Disapproval, what must you have before you take the retest?',
    choices: [
      'Additional training from an authorized instructor who finds you proficient to pass, and that instructor\'s endorsement',
      'A 30-day waiting period',
      'A new knowledge test',
      'A letter from the examiner who issued the disapproval',
    ],
    answer: 0,
    why: "61.49(a): an applicant who fails a practical test may reapply only after receiving the necessary training from an authorized instructor who has determined the applicant is proficient to pass, and an endorsement from the instructor who gave that training. The rule sets no waiting period, and the knowledge test report stays good for its 24 calendar months.",
    refs: [cfr('61.49'), cfr('61.39')],
  },
  {
    id: 'mo-knowledge-report-codes',
    kind: 'oral',
    codes: ['PA.I.A.K1', 'RM.private-asel'],
    level: 2,
    q: 'Your knowledge test report lists the ACS codes of the questions you missed, including PA.I.E.K1. What does that mean for today?',
    answer:
      "The report lists an ACS code for each element I answered wrong, and the ACS says the examiner must test any element I was shown deficient in, on top of at least one knowledge element and one risk management element in each task and every skill element. So I should expect airspace classes and their requirements to come up, probably inside a scenario. Before I could even apply, 61.39 required me to present the report and to have my instructor's endorsement that I'd demonstrated satisfactory knowledge of the subject areas I was deficient in. The report also has to be from within the 24 calendar months before the month I complete the practical test. I'd have gone back through every missed code with my instructor so I can show I understand it now.",
    keyPoints: [
      'Report lists ACS codes of missed elements',
      'Examiner must test those elements (ACS Appendix 1)',
      'Endorsement covering the deficient areas (61.39(a)(6)(iii))',
      'Present the report; 24 calendar months (61.39(a)(1)-(2))',
      'Reviewed each missed code before the ride',
    ],
    followUps: [
      "What's the minimum the examiner must test in each task?",
      'Your knowledge test report is 26 months old. Can you test today?',
      'Where would you look up what PA.I.E.K1 covers?',
    ],
    refs: [cfr('61.39'), acs('PA.I.E')],
  },
  {
    id: 'mo-what-gets-tested',
    kind: 'mc',
    codes: ['PA.I.A.K1', 'RM.private-asel'],
    level: 2,
    q: 'Per the ACS, what must the examiner test in each task on your practical test?',
    choices: [
      'All skill elements, at least one knowledge element, at least one risk management element, and any element you missed on the knowledge test',
      'Every knowledge, risk management and skill element',
      'Only the skill elements, since the knowledge test covered the rest',
      'Whatever the examiner chooses, as long as the flight lasts at least an hour',
    ],
    answer: 0,
    why: "ACS Appendix 1 sets the minimum per task: any elements in which you were shown deficient on the knowledge test, at least one knowledge element, at least one risk management element, and all skill elements unless the task says otherwise. Beyond that the examiner samples as needed and is told to test your ability to apply and correlate through scenarios, using rote questions only where they fit.",
    refs: [cfr('61.43'), acs('PA.I.A')],
  },
  {
    id: 'mo-ground-before-flight',
    kind: 'mc',
    codes: ['PA.I.A.K1', 'RM.private-asel'],
    level: 1,
    q: 'How does the ground portion of the practical test relate to the flight portion?',
    choices: [
      'You must pass the ground portion before the flight begins, and questioning continues throughout the flight',
      'Both are graded together at the end of the day',
      'Once the flight starts, no more knowledge questions may be asked',
      'The flight comes first so that weather cannot cancel it',
    ],
    answer: 0,
    why: "ACS Appendix 1: the ground portion lets the examiner decide whether you're ready to go fly, and you must pass it before the flight portion begins. Oral questioning continues throughout the entire practical test, so expect knowledge and risk questions in the airplane too, asked when it's safe to answer them.",
    refs: [cfr('61.43'), acs('PA.I.A')],
  },
  {
    id: 'mo-disqualifying-grounds',
    kind: 'mc',
    codes: ['PA.V.A.R2', 'PA.VII.B.R7', 'PA.II.B.S4'],
    level: 2,
    q: 'Which of these is on the ACS list of typical grounds for disqualification?',
    choices: [
      'Failing to clear the area before and while performing maneuvers',
      'Losing 80 feet in a steep turn and correcting at once',
      'Asking the examiner to repeat a question',
      'Reading the checklist during the run-up',
    ],
    answer: 0,
    why: "ACS Appendix 1 lists: any action or lack of action that requires the examiner's corrective intervention to keep the flight safe; failure to use proper and effective visual scanning to clear the area before and while performing maneuvers; consistently exceeding tolerances; failure to take prompt corrective action when tolerances are exceeded; and failure to exercise risk management. Eighty feet is inside the steep turn's ±100 feet, asking for clarification is good communication, and checklist use is expected.",
    refs: [cfr('61.43'), aim('4-4-15'), acs('PA.V.A')],
  },
  {
    id: 'mo-adm-failure-recorded',
    kind: 'mc',
    codes: ['PA.II.B.S4', 'PA.I.H.K4'],
    level: 2,
    q: 'You fly a maneuver within tolerances, but the way you got into it shows poor judgment. How does the ACS say the examiner treats a failure to use ADM?',
    choices: [
      'That task is failed, and the ADM skill element from the Flight Deck Management task also goes on the Notice of Disapproval',
      "It's a debrief comment only, since the maneuver met the tolerances",
      'It counts only if it leads to a tolerance being exceeded',
      'It fails Area I only',
    ],
    answer: 0,
    why: "ACS Appendix 2: if an applicant fails to use aeronautical decision-making, including SRM, in any task, the evaluator notes that task as failed and also includes the ADM skill element from Flight Deck Management (PA.II.B.S4) on the notice. 61.43(a)(4) makes sound judgment part of passing. Good numbers don't rescue a bad decision.",
    refs: [cfr('61.43'), acs('PA.II.B'), PHAK2],
  },
  {
    id: 'mo-asked-to-repeat',
    kind: 'mc',
    codes: ['PA.I.A.K1', 'RM.private-asel'],
    level: 2,
    q: "After your soft-field landing the examiner says, 'Let's see that one again.' Per the ACS, that means:",
    choices: [
      "The examiner judged the task incomplete or the outcome uncertain and must see it again; it isn't practice or instruction",
      'You failed the task, and the repeat is for training',
      'You get one free retry on any task you fail',
      'The examiner liked it and wants to see it again for the record',
    ],
    answer: 0,
    why: "ACS Appendix 1: if the evaluator determines a task is incomplete, or the outcome is uncertain, the evaluator must require the applicant to repeat that task or portions of it. The same paragraph says this does not permit instruction, practice or the repetition of an unsatisfactory task. So fly it again to the standard, as if it's the first one; don't read it as a bust and don't let it rattle you.",
    refs: [cfr('61.43'), acs('PA.IV.D')],
  },
  {
    id: 'mo-installed-equipment',
    kind: 'mc',
    codes: ['PA.II.B.S3', 'PA.I.G.R3', 'PA.VI.B.R1'],
    level: 2,
    q: "Your trainer has an autopilot you've only used a few times. On the practical test:",
    choices: [
      'The examiner is expected to test your knowledge of installed, operative systems and to see you manage the automation',
      "Equipment that 91.205 doesn't require can't be asked about",
      "You can declare it off limits because VFR doesn't need it",
      'Only glass-cockpit airplanes get automation questions',
    ],
    answer: 0,
    why: "ACS Appendix 3: the applicant is expected to demonstrate automation management using installed or available equipment such as an autopilot and avionics displays, and the evaluator is expected to test knowledge of the systems that are installed and operative, on the ground and in flight. PA.II.B.S3 asks you to program and manage the automation as applicable. Know how to engage it, read its modes and disconnect it, and know its limits.",
    refs: [acs('PA.II.B'), RMH],
  },
  {
    id: 'mo-examiner-takes-controls',
    kind: 'oral',
    codes: ['PA.II.B.S4', 'PA.I.H.K4'],
    level: 2,
    setup: "On short final the examiner says, 'I have the flight controls.'",
    q: 'What do you do, and what might it mean?',
    answer:
      "Let go and confirm it: 'You have the flight controls,' and look to see they're flying. That's the positive-exchange language the ACS asks for, because there must never be doubt about who's flying. Then I keep my eyes outside and help: traffic, the runway, the radio. It might be for a reason that has nothing to do with me, like traffic I didn't see, a setup for the next task, or the examiner showing something. But if it was to keep the flight safe because of something I did or didn't do, the ACS lists any action or lack of action that requires the examiner's corrective intervention as a typical ground for disqualification. Either way I don't argue in the air; I ask about it on the ground.",
    keyPoints: [
      "Releases and says 'You have the flight controls'; confirms visually",
      'Keeps scanning and supports the examiner',
      'Knows it may be traffic, setup or demonstration',
      'Intervention to keep the flight safe is a listed disqualifier',
      "Doesn't argue in flight",
    ],
    followUps: [
      'How do you hand the controls to me if you need to?',
      "You're not sure what the examiner just asked you to do. What do you say?",
      'What did you brief about control exchange before engine start?',
    ],
    refs: [acs('PA.II.B'), cfr('61.43'), RMH],
  },
  {
    id: 'mo-what-you-present',
    kind: 'oral',
    codes: ['PA.I.A.K1', 'PA.I.A.K4', 'RM.private-asel'],
    level: 2,
    q: "It's checkride morning. Hand me everything that makes you eligible today, and tell me why each is required.",
    answer:
      "My photo ID and my student pilot certificate: I must hold a student, sport or recreational certificate to be eligible (61.103(j)), and 61.3 wants the certificate and a photo ID with me. My medical certificate: 61.39 requires at least third class whenever a medical certificate is required. My knowledge test report, passed within the 24 calendar months before this month. My logbook, tabbed so you can see each 61.109 experience requirement, and the endorsements: the one for the knowledge test (61.103(d)); the one certifying my training on the 61.107 areas of operation and that I'm prepared for this test (61.103(f)); and the 61.39 endorsement that I've had training within the 2 calendar months before this month, am prepared, and have shown satisfactory knowledge of what I missed on the knowledge test. The completed, signed application, which is IACRA. I'm at least 17 (61.103(a)). Then the airplane: its documents and the maintenance records that show it's airworthy.",
    keyPoints: [
      'Photo ID and student pilot certificate',
      'Medical certificate (61.39(a)(4))',
      'Knowledge test report within 24 calendar months',
      'Logbook showing 61.109 experience, plus the 61.103 and 61.39 endorsements',
      'Completed, signed application; airplane documents and records',
    ],
    followUps: [
      'Your last training flight was three months ago. Problem?',
      'Show me the long solo cross-country in your logbook.',
      'Where in the aircraft records is the last annual?',
    ],
    refs: [cfr('61.39'), cfr('61.103'), cfr('61.109'), cfr('61.3')],
  },
  {
    id: 'mo-airplane-for-the-test',
    kind: 'oral',
    codes: ['PA.I.B.K3a', 'PA.I.B.S3', 'PA.I.B.K4', 'RM.private-asel'],
    level: 3,
    setup:
      'The airplane you plan to use has the autopilot and its only VOR receiver placarded INOP. The panel GPS works. There is no MEL.',
    q: 'Can we use it for your practical test?',
    answer:
      "Two questions. First, is it legal to fly? Under 91.213(d), neither item may be part of the VFR-day type certification equipment, marked required on the equipment list or the kinds of operations list for VFR, required by 91.205 or another rule for this flight, or required by an AD; each must be deactivated or removed and placarded, with any maintenance recorded; and a pilot or mechanic must determine it isn't a hazard. If all that holds, it's legal day VFR. Second, can the test be done in it? 61.45 says the airplane I furnish must have the equipment for each area of operation on the test, and the ACS says inoperative equipment must not interfere with the test's requirements. The navigation task asks me to use an airborne electronic navigation system, which the working GPS can do; the examiner decides whether it's suitable. The airplane also needs a standard airworthiness certificate, or a special one in the limited, primary or light-sport category, unless the examiner allows another, and controls both of us can reach.",
    keyPoints: [
      'Applies 91.213(d) item by item: required lists, 91.205, ADs, placard, hazard',
      '61.45: equipment for each required area of operation',
      'ACS: inoperative equipment must not interfere with the test',
      'GPS can serve the navigation-system task; examiner decides',
      'Airworthiness certificate type and controls (61.45)',
    ],
    followUps: [
      'Where do you find the equipment list and the kinds of operations list?',
      'Who may deactivate the VOR receiver?',
      'The stall warning horn is inoperative. Now what?',
    ],
    refs: [cfr('91.213'), cfr('61.45'), cfr('91.205'), acs('PA.I.B')],
  },
  {
    id: 'mo-airworthiness-cert-for-test',
    kind: 'mc',
    codes: ['PA.I.B.K4', 'RM.private-asel'],
    level: 2,
    q: "Without the examiner's special approval, which airplane may you furnish for your private pilot practical test?",
    choices: [
      'One with a standard airworthiness certificate, or a special certificate in the limited, primary or light-sport category',
      'Any airplane with a current annual, including an experimental amateur-built',
      'Only an airplane with a standard airworthiness certificate',
      'Any airplane, as long as it has dual controls',
    ],
    answer: 0,
    why: "61.45(a)(1): a U.S.-registered aircraft of the category and class sought with a standard airworthiness certificate, or a special airworthiness certificate in the limited, primary or light-sport category. Other airworthiness certificates, such as experimental, and some foreign or military aircraft are allowed only at the examiner's discretion (61.45(a)(2)). It also needs the equipment for each required task and controls both pilots can reach (61.45(b)-(c)).",
    refs: [cfr('61.45')],
  },
  {
    id: 'mo-spins-prohibited-placard',
    kind: 'mc',
    codes: ['PA.I.F.R2', 'PA.VII.D.K3', 'RM.private-asel'],
    level: 2,
    poh: true,
    q: "Your trainer is placarded 'Intentional spins prohibited.' Can you use it for the private pilot practical test?",
    choices: [
      "Yes: the private test has no spin to fly, so that limitation doesn't prohibit any required area of operation",
      'No: every airplane used for a practical test must be approved for spins',
      'Only if the examiner agrees to act as PIC',
      'Only with a special flight permit',
    ],
    answer: 0,
    why: "61.45(b) bars an airplane only if a prescribed operating limitation prohibits its use in an area of operation required on the test. Spin Awareness in the private ACS is knowledge and risk management with no skill elements, so you explain spins and recovery but never fly one. You still obey the placard: limitations in the AFM, markings and placards are binding (91.9). Flight instructor applicants are different: 61.49(b) requires a spin-certificated airplane for some CFI retests.",
    refs: [cfr('61.45'), cfr('91.9'), acs('PA.VII.D'), POH],
  },
  {
    id: 'mo-tolerance-excursion',
    kind: 'oral',
    codes: ['PA.V.A.R1', 'PA.V.A.R4', 'PA.V.A.K1'],
    level: 3,
    setup: "Halfway around your steep turn you glance in and see you're 120 feet high and still climbing.",
    q: 'What do you do, and how will the examiner look at it?',
    answer:
      "Fix it now and say so: 'High, correcting.' I relax some back pressure to stop the climb and work back to the entry altitude while holding the bank and airspeed. The standard is ±100 feet, and the ACS lists as unsatisfactory consistently exceeding tolerances, failing to take prompt corrective action when they're exceeded, and anything that makes the examiner step in. So how fast I notice and correct is exactly what's being watched; the examiner makes the call, and I make it easy by correcting at once and saying it. What I must not do is freeze, keep climbing, or roll out early and pretend it didn't happen. If it's gone badly, I roll out, say why, and let the examiner decide whether it needs to be repeated. Then the cause: I was looking inside too long. Eyes on the horizon, instruments in quick glances.",
    keyPoints: [
      'Corrects immediately and says it out loud',
      'Knows the standard is ±100 ft',
      'Unsatisfactory: consistent exceedance, slow correction, examiner intervention',
      'Never hides or ignores a deviation',
      'Names the cause: too much time inside',
    ],
    followUps: [
      'What usually causes a climb in a steep turn? A descent?',
      'Why does your entry airspeed matter so much here?',
      'Which way does the airplane want to roll in a steep turn, and why?',
    ],
    refs: [acs('PA.V.A'), cfr('61.43'), AFH10],
  },
]

// ── The traps examiners say catch applicants ─────────────────────────────
const traps: Question[] = [
  {
    id: 'mo-empty-weight-source',
    kind: 'oral',
    codes: ['PA.I.F.K2f', 'PA.I.F.S1', 'PA.I.B.S1', 'PA.I.F.R1'],
    level: 3,
    setup:
      "Your weight and balance uses a basic empty weight from the flight school's online aircraft list. The POH's sample loading problem shows a different number, and the logbooks show a new radio and an ADS-B unit were installed last year.",
    q: 'Which empty weight is right, and how do you know?',
    answer:
      "Neither of those. The empty weight and empty-weight CG come from this airplane's own current weight and balance record, in the AFM/POH or the permanent aircraft records; the PHAK says to use the latest weight and balance information there. The POH's sample problem is an example, not my airplane, and a website isn't an aircraft record. Weight changes from equipment have to be accounted for and noted in the weight and balance records, with the equipment list updated as appropriate, so after the radio and ADS-B installs I'd expect a revised record with that maintenance, and I'd use the newest one. I also check which empty weight it is: basic empty weight already includes unusable fuel and full engine oil, so I don't add them, but an older airplane's licensed empty weight has only undrainable oil, so I'd add the oil. If I can't find a current record, I can't do a real weight and balance, and the flight waits.",
    keyPoints: [
      "Uses this airplane's latest weight and balance record (PHAK)",
      "Rejects the POH sample and the website",
      'Equipment changes mean a revised record and equipment list',
      'Knows basic vs licensed empty weight (oil)',
      'No current record, no flight',
    ],
    followUps: [
      'Where in the records would the revision be?',
      "What's useful load, and how does it change after the radio install?",
      'Who is responsible for keeping that record current?',
    ],
    refs: [PHAK10, PHAK16, cfr('91.9'), POH],
    poh: true,
  },
  {
    id: 'mo-licensed-empty-weight',
    kind: 'mc',
    codes: ['PA.I.F.K2f', 'PA.I.F.S1'],
    level: 2,
    q: "An older airplane's records give a licensed empty weight rather than a basic empty weight. Compared with basic empty weight (GAMA), what does it leave out?",
    choices: [
      'The drainable engine oil: licensed empty weight includes only undrainable oil',
      'The unusable fuel',
      'The optional equipment',
      'Nothing; the two terms mean the same thing',
    ],
    answer: 0,
    why: "Per the PHAK, licensed empty weight (the pre-GAMA term) is the airframe, engine, unusable fuel and undrainable oil plus standard and optional equipment. GAMA standard empty weight includes full engine oil, and basic empty weight adds optional equipment to it. With a licensed empty weight you add the oil yourself; with basic empty weight you don't count it twice.",
    refs: [PHAK10],
  },
  {
    id: 'mo-standby-display-airspeed',
    kind: 'oral',
    codes: ['PA.I.B.K3a', 'PA.I.B.S3', 'PA.I.A.R2', 'PA.I.G.K1h'],
    level: 3,
    poh: true,
    setup:
      "The rental's round-dial airspeed indicator failed on the last flight and is placarded INOP. The airplane also has an electronic attitude display, installed under a supplemental type certificate, that shows airspeed and altitude. The owner says, 'Just use the airspeed on the new display.'",
    q: 'Can we go?',
    answer:
      "Not on that reasoning alone. 91.205(b) requires an airspeed indicator for day VFR, so the question is which instrument is approved to be it. A display installed under an STC is approved only for what its flight manual supplement says, and that supplement is part of the flight manual whose limitations I must follow (91.9). If the supplement approves the display's airspeed as the primary indication and the round gauge isn't required, then the dead gauge is inoperative equipment I handle under 91.213(d): deactivated, placarded, recorded if maintenance was involved, and judged no hazard. If the supplement says the display's airspeed is supplementary, or the round gauge is the required standby, a required instrument is inoperative and we don't go until it's fixed. I'd also want to know why it failed: if it's the pitot system, the new display may share it. I'd settle this with the supplement, the equipment list and maintenance, not at the hold-short line.",
    keyPoints: [
      '91.205(b) requires an airspeed indicator; which one is approved?',
      "The STC's flight manual supplement defines the display's approval (91.9)",
      'If approved as primary: handle the round gauge under 91.213(d)',
      'If supplementary only, or the round gauge is required: no-go',
      'Asks why it failed (shared pitot source?)',
    ],
    followUps: [
      'Where do you find the supplement and the equipment list?',
      'Is this airplane suitable for your practical test today?',
      "What's the risk on your first flight with a display you don't know?",
    ],
    refs: [cfr('91.205'), cfr('91.213'), cfr('91.9'), POH],
  },
  {
    id: 'mo-sump-skipped-hold-short',
    kind: 'oral',
    codes: ['PA.II.A.R4', 'PA.II.A.K3b', 'PA.II.B.K2', 'PA.II.A.R2'],
    level: 3,
    setup:
      "Run-up done, holding short on your checkride, you realize you never sampled the fuel: the line truck topped the tanks while you were inside. The examiner hasn't said a word.",
    q: 'What do you do?',
    answer:
      "Say it out loud and fix it: 'I missed the fuel samples after fueling. I'm taxiing back to shut down and take them.' The AFH says each tank sump should be drained during preflight and after refueling, and to confirm the fuel quantity by looking in the tanks, not just at the gauges. Water, the wrong grade, or a cap left off is exactly what stops an engine on takeoff. Taking off anyway so I don't look bad is the external pressure the risk management elements are about, and failure to exercise risk management is on the ACS list of grounds for disqualification. Catching my own mistake, owning it and correcting it is what a PIC does, and it costs ten minutes.",
    keyPoints: [
      "Admits it out loud; doesn't hide it",
      'Taxis back, shuts down, samples every drain',
      'AFH: sumps after refueling; verify quantity visually',
      'Names the trap: pressure not to look bad',
    ],
    followUps: [
      "The examiner says, 'We're short on time. Skip it.' Now?",
      'What are you looking for in the sample, and what if you find water?',
      'What else on your preflight would you never skip?',
    ],
    refs: [AFH2, cfr('91.7'), RMH],
  },
  {
    id: 'mo-efb-number-show-me',
    kind: 'oral',
    codes: ['PA.I.F.R1', 'PA.I.F.S2', 'PA.I.D.K1a', 'PA.I.D.R7', 'PA.I.F.R3'],
    level: 3,
    poh: true,
    setup: "Your EFB's performance page says today's takeoff distance over a 50-foot obstacle is 1,480 feet.",
    q: 'Show me where that number comes from.',
    answer:
      "The app is only as good as its inputs and its airplane profile, so I work it from the POH chart myself: pressure altitude from field elevation and the altimeter setting, the actual temperature, my takeoff weight from today's weight and balance, the headwind or tailwind component, and the chart's notes on runway surface and technique. If my number and the app's agree, good. If they don't, I trust the POH and find the error: the wrong airplane profile, the wrong weight or runway, or generic data for the model. Then I add a margin, because the chart assumes the conditions and technique in its notes, and my airplane, my technique and today's runway won't match them exactly. AC 91-78 lets an EFB stand in for paper references, but it doesn't replace understanding the numbers, and if the tablet dies I still need them.",
    keyPoints: [
      'Works the POH chart by hand with real inputs',
      'Inputs: pressure altitude, temperature, weight, wind, surface, technique',
      "On a mismatch, trusts the POH and finds the app's error",
      'Adds a margin to book numbers',
      "EFB doesn't replace understanding (AC 91-78)",
    ],
    followUps: [
      'What does a 5-knot tailwind do to that distance?',
      'Your tablet overheats at the hold short. How do you brief the departure now?',
      "Where did the app's airplane profile come from?",
    ],
    refs: [POH, ac('91-78'), PHAK11],
  },
  {
    id: 'mo-examiner-low-pass',
    kind: 'oral',
    codes: ['PA.I.H.K4', 'PA.I.D.R4', 'PA.I.D.K2', 'PA.II.B.S4'],
    level: 3,
    setup:
      "You're acting as PIC on the checkride, cruising 2,500 feet above a town. The examiner points: 'My friend lives in that subdivision. Drop down to 500 feet and give them a wave.'",
    q: 'What do you say?',
    answer:
      "No, politely. Over a congested area 91.119 requires 1,000 feet above the highest obstacle within 2,000 feet horizontally, and anywhere I need an altitude that would let me make an emergency landing without undue hazard to people or property on the surface. A low pass to wave could also be careless or reckless operation under 91.13. I'm PIC, the examiner isn't (61.47), and the PIC is the final authority (91.3). So: 'Unable, that's below the minimum safe altitude over a congested area. I'll stay here.' Going along to please someone with authority over my certificate is the external pressure I'm supposed to recognize, whether it's a test or not.",
    keyPoints: [
      'Declines and stays legal',
      '91.119: 1,000 ft above the highest obstacle within 2,000 ft over congested areas',
      '91.13 careless or reckless; 91.3 PIC final authority',
      'Recognizes pressure from an authority figure',
    ],
    followUps: [
      'Over open fields with nobody around, could you go to 500 feet?',
      "The examiner says, 'Cut across the corner of the Bravo, they won't mind.' Now?",
      'When may a PIC deviate from a rule?',
    ],
    refs: [cfr('91.119'), cfr('91.13'), cfr('91.3'), cfr('61.47')],
  },
]

// ── Clearing and collision avoidance ─────────────────────────────────────
const lookout: Question[] = [
  {
    id: 'mo-clear-before-maneuvers',
    kind: 'oral',
    codes: ['PA.V.A.R2', 'PA.VII.A.R5', 'PA.VII.B.R7', 'PA.VII.C.R7', 'PA.V.B.R2'],
    level: 2,
    q: 'Before your first maneuver the examiner says nothing about clearing. What do you do, and why does it matter so much on the checkride?',
    answer:
      "I clear without being asked, because collision avoidance belongs to the PIC. Clearing turns before every maneuver, such as two 90° turns in opposite directions; in a high-wing airplane I raise the wing toward the turn and look, in a low-wing I lower it; and I call 'clear left, clear right' out loud, as the AIM recommends in training. I pick an entry altitude that lets slow flight and stalls finish no lower than 1,500 feet AGL, as the ACS requires, note a field for an engine failure, and make a call on the practice-area frequency if there is one. The ACS lists failure to use proper visual scanning to clear the area before and while performing maneuvers as a typical ground for disqualification, and asking the examiner whether to clear tells them I'm not yet thinking like a PIC.",
    keyPoints: [
      "Clears unprompted; collision avoidance is the PIC's job",
      'Clearing turns, wing raised or lowered to look, called out loud',
      'Slow flight and stalls completed no lower than 1,500 ft AGL',
      'Emergency field and practice-area call',
      'Failure to clear is a listed disqualifier',
    ],
    followUps: [
      'Where are the blind spots in our airplane?',
      'How do you scan for traffic effectively?',
      'You spot traffic as you enter the stall. Now what?',
    ],
    refs: [aim('4-4-15'), AFH1, acs('PA.VII.B')],
  },
  {
    id: 'mo-climb-descent-scan',
    kind: 'oral',
    codes: ['PA.IV.A.R4', 'PA.IV.C.R4', 'PA.IV.E.R4', 'PA.IV.B.R4', 'PA.IV.F.R4', 'PA.III.B.R1'],
    level: 2,
    q: "On departure and arrival, how do you actually look for traffic, given your airplane's blind spots?",
    answer:
      "Before I taxi onto the runway I scan the approach path, turning if I need to so I can see final, both directions at a nontowered field. In the climb the nose hides what's ahead, so I make gentle banks left and right as I climb, and the same in descents, as the AIM recommends. In a high-wing airplane the wing hides the airspace above and into a turn, so I lift it and look before turning; in a low-wing, the blind side is below. I enter the pattern level at pattern altitude, because the AIM calls descending entries a specific collision hazard. I turn the landing light on for takeoff and near airports, per Operation Lights On. ADS-B In traffic helps, but not everyone shows on it, and every second on a tablet is a second not looking out.",
    keyPoints: [
      'Scans the approach areas before taking the runway',
      'Gentle banks during climbs and descents (AIM 4-4-15)',
      'Knows the blind spots; looks before turning',
      'Enters the pattern level, not descending',
      'Lights on; ADS-B In only supplements the scan',
    ],
    followUps: [
      'Where do most midair collisions happen?',
      'Another airplane shows no relative motion in your windshield. What does that mean?',
      'How do you scan: one sweep, or small sectors?',
    ],
    refs: [aim('4-4-15'), aim('4-3-24'), AFH1],
  },
  {
    id: 'mo-heads-down-divert',
    kind: 'oral',
    codes: ['PA.VI.C.R1', 'PA.VI.D.R1', 'PA.VI.A.R1', 'PA.VI.C.R2'],
    level: 3,
    setup:
      "The examiner says, 'Your destination just closed. Divert to the airport at your two o'clock, about 25 miles.' You're at 3,500 feet near a VOR that sits on a busy route.",
    q: "Talk me through the first two minutes. Where's the collision risk?",
    answer:
      "Fly first, then figure. I turn toward the new airport right away on a rough heading from the chart or a GPS direct-to, hold my altitude, and only then refine: course, distance, time, fuel, and the airspace and frequencies along the way. The risk is that all of that is heads-down work in a place where traffic converges: the AIM singles out VORs and airway intersections for sustained vigilance, and it names concentration on instruments or tablets as something that cuts how often you scan. So I do the chart work in short bursts and look outside between each step, keep the wings level and the altitude steady, use flight following if it's available, and announce my intentions on the frequency. A rough diversion that's started is better than a perfect one still being planned.",
    keyPoints: [
      'Turns toward the alternate promptly, then refines',
      'Heads-down work in short bursts, scanning between',
      'Traffic converges at VORs and busy routes (AIM 4-4-15)',
      'Holds altitude and heading; uses flight following',
    ],
    followUps: [
      'What must you know before you commit to that airport?',
      'How would you do this if your tablet died?',
      'When would this become a reason to declare an emergency?',
    ],
    refs: [aim('4-4-15'), PHAK16, acs('PA.VI.C')],
  },
  {
    id: 'mo-cruise-snapshot',
    kind: 'oral',
    codes: ['PA.VI.A.R2', 'PA.I.H.R3', 'PA.IX.B.R1', 'PA.VI.C.K1'],
    level: 3,
    setup: 'Twenty minutes into the cross-country, the examiner covers the GPS display.',
    q: "Where are we, where would you land right now, and where's the nearest airport?",
    answer:
      "A pilot who's keeping situational awareness can answer without hunting. Where: on my course line between my last checkpoint and the next, with the time I passed the last one and my estimate for the next from the nav log. Engine-out right now: the field I've been keeping in mind, inside gliding distance from this altitude, into the wind if I can. Nearest airport: I know it from my plan and the chart, and which way it is. I should also know the airspace I'm in and what's above and below, the frequency I'm on and the next one, my fuel remaining in time, and how the weather is trending. The PHAK describes situational awareness as perceiving and understanding everything about the pilot, the airplane, the environment and the operation that affects safety, and keeping it running is what lets an emergency start from a plan instead of from zero.",
    keyPoints: [
      'Position from the nav log and last checkpoint time',
      'An engine-out field always in mind',
      'Nearest airport and its direction without the GPS',
      'Airspace, frequencies, fuel in time, weather trend',
      'Situational awareness as a running habit (PHAK)',
    ],
    followUps: [
      'The engine quits now. Go.',
      "What's the first thing that erodes situational awareness?",
      'How would you find your position if you weren\'t sure?',
    ],
    refs: [PHAK2, AFH18, acs('PA.VI.A')],
  },
]

// ── Runway, weather and aerodynamics the bank lacked ─────────────────────
const knowledge: Question[] = [
  {
    id: 'mo-distance-remaining-abort',
    kind: 'oral',
    codes: ['PA.II.D.K3', 'PA.IV.A.R3a', 'PA.IV.E.R3a', 'PA.II.F.S1'],
    level: 3,
    poh: true,
    setup:
      'You are departing a 5,000-foot runway that has distance remaining signs. Your POH numbers for today give a ground roll of about 1,400 feet.',
    q: 'How do you use those signs, and when do you abort?',
    answer:
      "Before I take the runway I pick my abort point. The AFH says to identify a point along the runway where the airplane should be airborne, and if I reach it without being airborne, I reject the takeoff right away: power to idle, maximum braking, keep directional control. The distance remaining signs are black with white numbers giving the landing runway left in thousands of feet, so I tie my point to a sign: with a 1,400-foot roll on this runway I expect to be off before the '3' sign, which sits 2,000 feet from the start. The AFH also suggests adding the POH takeoff and landing ground rolls as an estimate of what it takes to accelerate and then stop. I brief the other reasons to reject too: a rough engine or low power, slow acceleration, no airspeed indication, something on the runway, or not being able to hold the centerline.",
    keyPoints: [
      'Plans an abort point before takeoff (AFH)',
      'Signs: black with white numbers, thousands of feet remaining (AIM 2-3-13)',
      'Ties the abort point to a sign using POH numbers',
      'Reject: idle, maximum braking, directional control',
      'Briefs the other reasons to reject',
    ],
    followUps: [
      'The runway has no distance remaining signs. How do you pick your point?',
      'Why add the takeoff and landing ground rolls together?',
      "You're airborne but climbing poorly. Now what?",
    ],
    refs: [aim('2-3-13'), AFH6, POH],
  },
  {
    id: 'mo-occluded-front',
    kind: 'oral',
    codes: ['PA.I.C.K3e', 'PA.I.C.K2b'],
    level: 2,
    q: 'On the surface analysis chart a purple frontal line crosses your route. What is it, and what weather do you expect?',
    answer:
      "An occluded front: a fast-moving cold front has caught up with a slower warm front. As it approaches I expect warm-front weather first, with stratiform clouds, steady precipitation, poor visibility and falling pressure, followed right away by cold-front weather. The type matters. In a cold-front occlusion the colder air behind the cold front undercuts the cool air ahead and lifts the warm front aloft, giving a mix of warm- and cold-front weather if the air is stable. In a warm-front occlusion the air ahead is colder, so the cold front rides up over it, and if the air forced aloft is unstable the weather is more severe: embedded thunderstorms, rain and fog. For a VFR trip, thunderstorms I can't see inside the clouds, plus low ceilings and visibility, are reasons to stay on the ground or go well around.",
    keyPoints: [
      'A cold front overtakes a warm front',
      'Warm-front weather first, then cold-front weather',
      'Cold-front vs warm-front occlusion',
      'Unstable air aloft: embedded thunderstorms, rain, fog',
      'VFR decision: stay or route well around',
    ],
    followUps: [
      'And an alternating red and blue line?',
      'Which products would show you the clouds and visibility along that front?',
      'What happens to the wind as a front passes?',
    ],
    refs: [PHAK12, awh('Ch 11 Air Masses, Fronts, and the Wave Cyclone Model')],
  },
  {
    id: 'mo-stationary-front',
    kind: 'mc',
    codes: ['PA.I.C.K3e', 'PA.I.C.K2b'],
    level: 1,
    q: 'A stationary front has sat across your route for days. What weather do the FAA handbooks associate with it?',
    choices: [
      'Typically a mixture of the weather found in warm and cold fronts, lingering for days',
      'Clear skies, because neither air mass is moving',
      'A wind shift only, with no clouds or precipitation',
      'Severe thunderstorms in every case',
    ],
    answer: 0,
    why: "When the forces of two air masses are about equal, the boundary stays put and influences local weather for days. Clouds and precipitation still form in the warm air rising along it, and the weather is typically a mix of warm- and cold-front weather. The surface analysis draws it as an alternating red and blue line.",
    refs: [PHAK12, awh('Ch 11 Air Masses, Fronts, and the Wave Cyclone Model')],
  },
  {
    id: 'mo-vg-diagram',
    kind: 'oral',
    codes: ['PA.I.F.K3', 'PA.V.A.K2c', 'PA.V.A.K2d', 'PA.VIII.E.R7'],
    level: 2,
    poh: true,
    q: 'Draw me a V-G diagram for our airplane and show me where maneuvering speed comes from.',
    answer:
      "Airspeed across the bottom, load factor up the side. A curved line rises from the 1-G stall speed: it's the most lift the wing can make, and since that grows with the square of airspeed, at twice the stall speed the wing can make about 4 G. Above that line the wing stalls, so the airplane can't get there. Horizontal lines mark the positive and negative limit load factors for the category, 3.8 and -1.52 G for a normal-category airplane, 4.4 and -1.76 for utility; my POH gives ours. Where the stall curve meets the positive limit is maneuvering speed: below it the wing stalls before it can exceed the limit load, so full control deflection or a gust can't overstress the structure; above it, it can. Across the speed range sit the normal operating range up to Vno, the caution range from Vno to Vne, and Vne. At a lighter weight the airplane stalls at a lower speed, so its curve reaches the limit sooner and Va is lower.",
    keyPoints: [
      'Axes: airspeed vs load factor',
      'Curved line = maximum lift; the airplane stalls above it',
      'Limit load factors by category, per the POH',
      'Va = where the stall curve meets the positive limit',
      'Normal range to Vno, caution range, Vne',
    ],
    followUps: [
      'Why slow to Va or below in turbulence, and why is that not a guarantee?',
      'What happens to Va as you burn fuel?',
      "What's the difference between limit load and ultimate load?",
    ],
    refs: [PHAK5, POH],
  },
  {
    id: 'mo-international-trip',
    kind: 'oral',
    codes: ['PA.I.A.K2', 'PA.I.E.K3', 'PA.I.D.K4', 'PA.IX.D.K3c'],
    level: 3,
    setup: "A friend asks you, a new private pilot, to fly to an island country 60 miles offshore next month.",
    q: "Can you, and what's different about this trip?",
    answer:
      "Yes. A student pilot couldn't act as PIC on an international flight (61.89), but a private pilot can. Leaving the country means crossing an ADIZ, so Part 99 applies: a filed, activated and closed flight plan, designated DVFR for a VFR flight, a functioning two-way radio with a listening watch, and the transponder on with altitude reporting. Outside the U.S., 91.703 has me follow the other country's rules there and ICAO Annex 2 over the high seas. I'd plan the customs requirements of both countries and the radio licensing the FCC requires for international flight well ahead. Then the water: 60 miles is far beyond gliding distance, so life vests, a raft I know how to use, a signaling device, and a ditching brief for my passenger. 91.205's flotation rule only covers flying for hire, but the water doesn't care. Fuel, the weather on both ends, and an altitude that keeps me in radio and radar contact finish the plan.",
    keyPoints: [
      'Private pilots may fly internationally; student pilots may not (61.89)',
      'ADIZ (Part 99): DVFR flight plan, two-way radio, transponder with altitude',
      '91.703: foreign rules abroad, ICAO Annex 2 over the high seas',
      'Customs and radio licensing planned ahead',
      'Overwater survival gear and a ditching brief',
    ],
    followUps: [
      'Under Part 99, how close to your planned departure time must you leave?',
      'Your radio fails inside the ADIZ. What does Part 99 allow?',
      'You have to ditch. Which way do you land relative to the swell?',
    ],
    refs: [cfr('99.9'), cfr('99.11'), cfr('99.13'), cfr('91.703'), cfr('61.89'), aim('6-3-3')],
  },
]

export const mockOrals: Bank = {
  name: 'mock-orals',
  questions: [...theTest, ...traps, ...lookout, ...knowledge],
}
