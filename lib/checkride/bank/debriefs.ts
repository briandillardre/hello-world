/**
 * Debriefs bank: the questions and traps applicants actually report from
 * private pilot (ASEL) checkrides, gathered from public checkride debriefs and
 * oral-exam threads and kept only where the other banks don't already ask the
 * same thing. Paraphrased; no people, schools, places or tail numbers.
 *
 * Questions only: the other banks own the drills and primers. Every rule was
 * checked against eCFR as of 2026-12-03, the FAA's HTML AIM, the ACS
 * (FAA-S-ACS-6C, including its appendices), the PHAK (FAA-H-8083-25C), the AFH
 * (FAA-H-8083-3C) and AC 00-46F. Airplane numbers are never stated: they come
 * from the POH.
 */
import type { Bank, Question, Ref } from '../types'

const c = (s: string): Ref => ({ k: 'cfr', s })
const aim = (p: string): Ref => ({ k: 'aim', p })
const ac = (id: string): Ref => ({ k: 'ac', id })
const acs = (code: string): Ref => ({ k: 'acs', code })
const POH: Ref = { k: 'poh' }
const CS: Ref = { k: 'cs' }
const PHAK = (ch: string): Ref => ({ k: 'hb', id: 'FAA-H-8083-25', ch })
const AFH = (ch: string): Ref => ({ k: 'hb', id: 'FAA-H-8083-3', ch })
const RMH: Ref = { k: 'hb', id: 'FAA-H-8083-2' }

// ── The checkride itself: how it can end ───────────────────────────────────
const theRide: Question[] = [
  {
    id: 'db-ride-three-outcomes',
    kind: 'mc',
    codes: ['PA.I.A.K1'],
    level: 1,
    q: 'Per the ACS, a practical test can end in only three ways. Which list is right?',
    choices: [
      'Temporary airman certificate, Notice of Disapproval of Application, or Letter of Discontinuance',
      'Pass, conditional pass pending retraining, or fail',
      'Temporary certificate, pink slip with no credit for anything, or referral to the FSDO',
      'Pass, or fail with credit only for the oral',
    ],
    answer: 0,
    why:
      "ACS Appendix 1 lists exactly three outcomes: satisfactory (temporary certificate), unsatisfactory (Notice of Disapproval of Application, listing the areas failed and not tested) and a Letter of Discontinuance when the test stops for something other than performance, such as weather, airworthiness or illness. There is no conditional pass. And a disapproval is not 'no credit for anything': under 61.43(f) the areas you passed count if you finish the rest within 60 days and meet the other conditions.",
    refs: [acs('PA.I.A'), c('61.43')],
  },
]

// ── Documents: the ones you carry, the ones you lose ───────────────────────
const documents: Question[] = [
  {
    id: 'db-docs-stolen-wallet',
    kind: 'oral',
    codes: ['PA.I.A.K4', 'PA.I.A.S1', 'PA.I.A.K3'],
    level: 3,
    setup:
      'A month after your checkride you fly to the coast for the weekend. Sunday morning your wallet is stolen: pilot certificate, medical certificate and driver\'s license all gone. The airplane is fine and you are current.',
    q: 'Can you fly home today? What would make it legal?',
    answer:
      "Not as things stand. 61.3(a) says I may act as a required pilot only with my pilot certificate, or one of the documents it lists, in my physical possession or readily accessible in the aircraft, plus a photo ID: a driver's license, a government ID card, a military ID, a passport, or another form the FAA accepts. 61.3(c) needs my medical certificate, or other documentation acceptable to the FAA, the same way, unless I'm flying under BasicMed. The fix is 61.29: I request a replacement certificate, and the FAA can issue a document conveying temporary authority, which counts under 61.3(a)(1)(iv) and is good for up to 60 days while the duplicate is on its way. The medical side has the same temporary-authority provision through the Aerospace Medical Certification Division. With those documents and a passport, I can go. Until then I don't fly, even though I know I'm certificated.",
    keyPoints: [
      'Certificate in physical possession or readily accessible (61.3(a)(1))',
      'Photo ID required too, and what counts (61.3(a)(2))',
      'Medical certificate (or acceptable documentation / BasicMed) (61.3(c))',
      'Temporary authority under 61.29(e), up to 60 days',
      'No flying on "I know I hold it"',
    ],
    followUps: [
      'Would a photo of your certificate on your phone work?',
      'You fly under BasicMed. What changes in this story?',
    ],
    refs: [c('61.3'), c('61.29'), acs('PA.I.A.K4')],
  },
  {
    id: 'db-docs-temporary-certificate',
    kind: 'mc',
    codes: ['PA.I.A.K4', 'PA.I.A.K1'],
    level: 1,
    q: 'You pass today and receive a temporary airman certificate. Under 61.17, it expires:',
    choices: [
      'On the expiration date shown, when you receive the permanent certificate, or when you are notified the certificate is denied or revoked, whichever comes first',
      'After exactly 90 days, whether or not the permanent certificate has arrived',
      'Never, as long as you carry it with your photo ID',
      'When your next flight review is due',
    ],
    answer: 0,
    why:
      "61.17: a temporary certificate is issued for up to 120 days, and it expires on the date shown on it, on receipt of the permanent certificate, or on receipt of a notice that the certificate sought is denied or revoked. Read the date printed on yours: if it passes before the plastic card arrives, you can't act as PIC on it, so contact the FAA's Airmen Certification Branch well before that date.",
    refs: [c('61.17'), c('61.3')],
  },
  {
    id: 'db-quals-turboprop-or-jet',
    kind: 'oral',
    codes: ['PA.I.A.K2', 'PA.I.A.R2', 'PA.I.A.K1'],
    level: 3,
    setup: 'Strictly legally, setting aside insurance and good sense, the examiner asks about two airplanes you might fly after today.',
    q: 'Airplane one is a pressurized single-engine turboprop under 12,500 pounds, with retractable gear, flaps and a constant-speed prop, certified to above 25,000 feet. Airplane two is a single-engine jet. What would you need for each?',
    answer:
      "Neither is covered by my certificate alone. The turboprop is a single-engine land airplane under 12,500 pounds and not turbojet-powered, so no type rating under 61.31(a). But I'd need three one-time endorsements under 61.31: complex, since it has retractable gear, flaps and a controllable-pitch propeller (61.31(e)); high-performance, since the engine is well over 200 horsepower (61.31(f)); and the high-altitude endorsement for a pressurized aircraft with a service ceiling or maximum operating altitude above 25,000 feet (61.31(g)). The jet needs a type rating, because 61.31(a)(2) requires one for any turbojet-powered airplane regardless of weight. Being legal isn't the same as being safe, so this is where training, insurance requirements and my personal limits come in, and once I'm up high, 91.211's oxygen rules too.",
    keyPoints: [
      'Turboprop under 12,500 lb: no type rating (61.31(a))',
      'Complex, high-performance and high-altitude endorsements (61.31(e)-(g))',
      'Any turbojet-powered airplane needs a type rating (61.31(a)(2))',
      'Legal is not proficient: training, insurance, personal limits',
    ],
    followUps: ['Which of those endorsements expire, and which need a flight review in that airplane?'],
    refs: [c('61.31'), c('1.1'), c('61.1')],
  },
  {
    id: 'db-basicmed-who-examines',
    kind: 'mc',
    codes: ['PA.I.A.K5'],
    level: 2,
    q: 'You\'re renewing BasicMed. The clinic offers a physical with a nurse practitioner today. Under 61.23 and Part 68, who must perform the comprehensive medical examination?',
    choices: [
      'A State-licensed physician, using the FAA\'s comprehensive medical examination checklist',
      'Any licensed health-care provider who can sign the checklist, including a nurse practitioner',
      'An FAA aviation medical examiner only',
      'Nobody; BasicMed needs only the online course',
    ],
    answer: 0,
    why:
      "61.23(c)(3) requires a comprehensive medical examination with a State-licensed physician within the previous 48 calendar months, and Part 68 (68.5) says the physician conducts it using the checklist in 68.7. A nurse practitioner or physician assistant is not a physician. It doesn't have to be an AME, and the online medical education course is a separate requirement every 24 calendar months.",
    refs: [c('61.23'), c('68.5'), c('68.7'), { k: 'cfrPart', p: '68' }],
  },
]

// ── Airworthiness gotchas examiners keep using ─────────────────────────────
const airworthiness: Question[] = [
  {
    id: 'db-air-stall-warning-inop',
    kind: 'oral',
    codes: ['PA.I.B.K3a', 'PA.I.B.S3', 'PA.I.B.R1', 'PA.I.B.K3c'],
    level: 3,
    poh: true,
    setup:
      'Preflight for the checkride. You test the stall warning the way your POH shows, and nothing happens. The airplane has no MEL.',
    q: 'The stall warning isn\'t on the 91.205 list. Can we go?',
    answer:
      "Not on that basis alone. 91.205 is only one of four tests in 91.213(d)(2). With no MEL I check: is it part of the VFR-day type-certification equipment for this airplane; is it marked required on the airplane's equipment list or on the KOEL for day VFR; is it required by 91.205 or another rule; and does an AD require it. Certification standards require a clear and distinctive stall warning (today's 23.2150(a)), so in most training airplanes it shows up as required equipment, and then it's a no-go: it gets fixed, or, if the airplane has to be moved to be fixed, it flies on a special flight permit (91.213(e)). Only if all four answers are 'not required' could it be deferred, and then it must be removed or deactivated, placarded INOPERATIVE, with a pilot or mechanic deciding it isn't a hazard. And on a checkride where slow flight and stalls depend on recognizing the warning, I wouldn't want to fly without it anyway.",
    keyPoints: [
      '91.205 is only one of the 91.213(d)(2) tests',
      'Type certification, equipment list / KOEL, 91.205, ADs',
      'Certification requires a stall warning; usually required equipment',
      'Required = no-go (repair, or a special flight permit to move it, 91.213(e))',
      'Deferral needs removal or deactivation, INOP placard, hazard determination',
    ],
    followUps: [
      'Where would you find the equipment list for this airplane?',
      'Your rental\'s landing light is out instead. Same flow?',
    ],
    refs: [c('91.213'), c('23.2150'), c('91.205'), ac('91-67'), POH],
  },
  {
    id: 'db-air-who-needs-100-hour',
    kind: 'mc',
    codes: ['PA.I.B.K1b', 'PA.I.B.K1e'],
    level: 2,
    q: 'All four airplanes have a current annual and are 110 hours past it. Which one also needs a 100-hour inspection before today\'s flight?',
    choices: [
      'The flight school\'s airplane, which the school\'s instructor uses to give you paid dual',
      'Your own airplane, in which a freelance instructor you pay gives you dual',
      'A club airplane in which a private pilot takes friends who pay their pro rata share of fuel',
      'A rental you fly solo for your own practice',
    ],
    answer: 0,
    why:
      "91.409(b) applies to an aircraft carrying any person other than a crewmember for hire, and to flight instruction for hire in an aircraft provided by the person giving the instruction. The school provides the airplane and charges for the instruction, so it needs the 100-hour (or an annual within the last 100 hours). When you provide the airplane, the paid instructor doesn't trigger it. Pro rata sharing under 61.113(c) isn't carriage for hire, and a solo rental carries nobody and involves no instruction.",
    refs: [c('91.409'), c('61.113')],
  },
  {
    id: 'db-air-information-manual',
    kind: 'oral',
    codes: ['PA.I.B.K1', 'PA.I.B.S1', 'PA.I.F.R2'],
    level: 2,
    poh: true,
    setup:
      'The examiner pulls the book out of the seat pocket. The cover says "Information Manual," and nothing on it ties it to this airplane.',
    q: 'Is this the book the regulations require on board?',
    answer:
      "Probably not. 91.9(b)(1) says that for an airplane that needs an approved Airplane Flight Manual under 21.5, which covers airplanes with no flight time before March 1, 1979, a current, approved AFM must be available in the aircraft. A generic information manual is a copy for study; it isn't the approved flight manual for this airplane. So I'd look for the airplane's own approved POH/AFM, with its limitations section, its current weight and balance and equipment list, and any supplements for installed equipment like the GPS or autopilot. For an older airplane that isn't required to have an AFM, 91.9(b)(2) allows approved manual material, markings and placards instead. Either way, 91.9(a) says I must comply with the limitations in the approved manual, markings and placards, so I need the right book to know them.",
    keyPoints: [
      'AFM required for airplanes with no flight time before March 1, 1979 (21.5)',
      'A current, approved AFM must be in the airplane (91.9(b)(1))',
      'Generic information manual is not the approved manual',
      'Includes current W&B, equipment list, supplements',
      'Older airplanes: manual material, markings and placards (91.9(b)(2))',
    ],
    followUps: ['Where in the book are the limitations, and which parts are FAA-approved?'],
    refs: [c('91.9'), c('21.5'), PHAK('Ch 9 Flight Manuals and Other Documents'), POH],
  },
]

// ── Rules examiners like to spring as "can you…?" ──────────────────────────
const regsGotchas: Question[] = [
  {
    id: 'db-reg-show-off-bank-pitch',
    kind: 'oral',
    codes: ['PA.I.A.K2', 'PA.I.F.R2', 'PA.V.A.K2d'],
    level: 2,
    poh: true,
    setup:
      'After you pass, a friend rides along and asks you to show them the steep turns from your checkride, and then "something steeper, like a wingover."',
    q: 'What may you do with them aboard?',
    answer:
      "The 45-degree steep turn is fine, if the area is clear and I'm high enough. The wingover is where the rules bite. 91.307(c) says that with anyone aboard other than a crewmember, I may not intentionally exceed 60 degrees of bank or 30 degrees nose-up or nose-down unless every occupant wears an approved parachute; the exceptions are flight tests for a certificate and maneuvers like spins required for a rating when an instructor gives them. On top of that, 91.303 defines aerobatic flight as an intentional abrupt change in attitude, an abnormal attitude or abnormal acceleration not needed for normal flight, and bans it over congested areas or open-air assemblies, inside the surface areas of Class B, C, D or E airspace, within 4 NM of a Federal airway centerline, below 1,500 feet AGL, or with less than 3 miles visibility. And the POH: most trainers prohibit aerobatics and limit maneuvers by category and load factor. So my friend gets a smooth 45-degree turn and nothing more.",
    keyPoints: [
      '60° bank / 30° pitch with passengers needs parachutes (91.307(c))',
      'Exceptions: flight tests; required maneuvers with an instructor (91.307(d))',
      'Aerobatic flight definition and where it is banned (91.303)',
      'POH limitations: category, load factor, prohibited maneuvers',
    ],
    followUps: ['Your steep turn on the checkride had a passenger, the examiner. Why was that legal?'],
    refs: [c('91.307'), c('91.303'), c('91.9'), POH],
  },
  {
    id: 'db-reg-dropping-objects',
    kind: 'mc',
    codes: ['PA.I.A.K2'],
    level: 1,
    q: 'A friend wants to drop a bag of flour onto a target in an empty field from your airplane. Under 91.15:',
    choices: [
      'The PIC may allow it if reasonable precautions are taken to avoid injury or damage to persons or property',
      'Nothing may ever be dropped from a civil aircraft in flight',
      'Only with a waiver from the FAA',
      'Only below 500 feet AGL over unpopulated land',
    ],
    answer: 0,
    why:
      "91.15 forbids the PIC to allow any object to be dropped that creates a hazard to persons or property, and then says it does not prohibit dropping an object if reasonable precautions are taken to avoid injury or damage. The tempting 'never' answer is wrong. The rest of Part 91 still applies: 91.119's minimum altitudes and 91.13's ban on careless or reckless operation.",
    refs: [c('91.15'), c('91.119'), c('91.13')],
  },
  {
    id: 'db-reg-nasa-report',
    kind: 'oral',
    codes: ['PA.I.E.S2', 'PA.I.E.R1', 'PA.III.A.R1'],
    level: 3,
    setup:
      'Flying home after a busy day, you realize from your track log that you clipped the edge of a Class C shelf for about two minutes without talking to approach. Nobody called you.',
    q: 'What do you do now?',
    answer:
      "First, own it and learn from it: why did it happen, and what in my planning and cockpit setup failed. Then file a report with NASA's Aviation Safety Reporting System. AC 00-46F says the FAA treats filing as a constructive attitude, and although a violation can still be found, no civil penalty or certificate suspension is imposed if the violation was inadvertent and not deliberate, didn't involve a criminal offense, an accident or a lack of qualification or competency, I haven't been found in violation in the previous 5 years, and I file within 10 days after the violation or after I became aware of it. The FAA also may not use the report itself in enforcement. If ATC had given me a number to call, I'd call and be factual. The fix going forward: plan the airspace on the route, use flight following, and set the moving map to warn me of airspace.",
    keyPoints: [
      'Debrief the cause honestly',
      'File an ASRS report within 10 days (AC 00-46F)',
      'Conditions: inadvertent, no crime or accident or competency issue, none in 5 years',
      'Waives the sanction, not the finding',
      'Report can\'t be used for enforcement; fix the planning habit',
    ],
    followUps: [
      'Does the report protect you if the bust caused a near midair with an airliner?',
      'What should you have done the moment you realized you were inside?',
    ],
    refs: [ac('00-46'), c('91.130'), aim('3-2-4')],
  },
  {
    id: 'db-atc-resume-own-navigation',
    kind: 'oral',
    codes: ['PA.VI.B.K3', 'PA.III.A.K2', 'PA.I.D.R5'],
    level: 2,
    setup:
      'On flight following, approach says, "Fly heading two five zero, maintain five thousand five hundred." Ten minutes later: "Resume own navigation." You want to climb to 7,500 for a better tailwind.',
    q: 'Can you just climb?',
    answer:
      "No. The Pilot/Controller Glossary defines \"resume own navigation\" as giving me back navigational responsibility after a vector. It says nothing about altitude, so the altitude instruction stands. 91.123(b) says I may not operate contrary to an ATC instruction where ATC is exercised, except in an emergency, and if I'm unsure of a clearance or instruction 91.123(a) says to ask. So I'd call: \"Request climb to seven thousand five hundred.\" When ATC no longer needs to assign altitudes they'll say so; in Class B and in a TRSA the AIM phrase is \"Resume appropriate VFR altitudes,\" and then I return to a 91.159 altitude. Even when no altitude has been assigned, telling the controller before I change altitude is good practice, and the AIM asks for it in a TRSA.",
    keyPoints: [
      '"Resume own navigation" = navigation only (P/CG)',
      'Assigned altitude stands; comply with instructions (91.123(b))',
      'Ask for the climb',
      '"Resume appropriate VFR altitudes" ends an altitude assignment',
      'Coordinate altitude changes with ATC',
    ],
    followUps: ['A vector would take you into a cloud. What do you do?'],
    refs: [{ k: 'pcg' }, c('91.123'), aim('3-2-3'), aim('4-1-18')],
  },
  {
    id: 'db-reg-why-cloud-clearances',
    kind: 'oral',
    codes: ['PA.I.E.S1', 'PA.I.E.K1', 'PA.I.E.R1'],
    level: 3,
    q: '91.155 doesn\'t just say "stay out of clouds." Why keep 500 below, 1,000 above and 2,000 horizontal? Why does it grow at 10,000 MSL, and why is Class B only "clear of clouds"?',
    answer:
      "Because the threat isn't the cloud, it's what's inside it. IFR airplanes fly through clouds legally, and VFR separation from them is see and avoid. The buffers give me and an IFR airplane that pops out of a cloud time to see each other and react, with more room above and to the side than below. At or above 10,000 MSL the 250-knot limit of 91.117(a) no longer applies, so closure rates go up, and the rule asks for 5 miles visibility and 1,000 below, 1,000 above, 1 mile horizontal. In Class B I need a clearance and ATC provides separation and sequencing to VFR aircraft (AIM 3-2-3), so the cloud buffer isn't how I'm protected there, and the rule becomes 3 miles and clear of clouds. That's also why that relief stops at the Class B boundary: just outside, nobody is separating me.",
    keyPoints: [
      'Buffers protect against IFR traffic emerging from clouds; see and avoid',
      'Above 10,000 MSL no 250-knot limit (91.117(a)); bigger buffers, 5 SM',
      'Class B: clearance required, ATC separates VFR (AIM 3-2-3)',
      'Relief ends at the Class B boundary',
    ],
    followUps: ['So what are the minimums just under a Class B shelf, in Class E?'],
    refs: [c('91.155'), c('91.117'), aim('3-2-3'), aim('3-1-4')],
  },
]

// ── Chart reading the examiner points at ───────────────────────────────────
const charts: Question[] = [
  {
    id: 'db-chart-flag-and-star',
    kind: 'mc',
    codes: ['PA.I.E.K2', 'PA.VI.A.K4c', 'PA.VI.B.K2'],
    level: 1,
    q: 'Near a Class C airport the sectional shows a small magenta flag at a highway interchange, and elsewhere a four-point star labeled with a five-letter name starting "VP." Which is true?',
    choices: [
      'The flag is a visual checkpoint (and a VFR waypoint you can name to ATC); a stand-alone "VP" star is a VFR waypoint for your GPS, not meant for radio calls',
      'Both are mandatory VFR reporting points where you must call the tower',
      'The flag marks a VFR waypoint you may file on an IFR flight plan',
      'The star marks an IFR fix that VFR pilots may not use',
    ],
    answer: 0,
    why:
      "AIM 1-1-17: VFR waypoints have five-letter names beginning \"VP,\" retrievable from the navigation database. Stand-alone VFR waypoints use the same four-point star as IFR waypoints, and their names aren't intended to be pronounced or used with ATC. VFR waypoints collocated with visual checkpoints are shown by small magenta flags; those are pronounceable from the checkpoint name and may be used in ATC communications. VFR waypoints may not be used on IFR flight plans, and using them doesn't relieve you of Part 91.",
    refs: [aim('1-1-17')],
  },
  {
    id: 'db-chart-class-d-extension',
    kind: 'oral',
    codes: ['PA.I.E.K2', 'PA.I.E.K1', 'PA.I.E.S1'],
    level: 2,
    setup:
      'The examiner points at a towered airport ringed by a dashed blue line, with a dashed magenta rectangle sticking out of one side along the extended runway.',
    q: 'What is that magenta extension, and what does it mean for you?',
    answer:
      "The dashed blue ring is the Class D surface area. The dashed magenta extension is a surface area arrival extension for the instrument approaches. AIM 3-2-5 says extensions of 2 miles or less stay part of the Class D, but if any extension is longer than 2 miles, all of them are Class E. So that box is Class E from the surface. Just passing through the Class E extension needs no radio call; landing at the airport means two-way contact before I enter the Class D (91.129(c)). But it's a surface area for the airport: the VFR minimums of 91.155 apply, including no VFR beneath a ceiling below 1,000 feet, and I can't take off, land or enter the pattern there unless ground visibility is at least 3 miles. If the Class D is part-time and goes to Class E when the tower closes, the extensions stay Class E; if it goes to Class G, they become Class G too.",
    keyPoints: [
      'Dashed blue = Class D surface area',
      'Dashed magenta extension = Class E surface extension when any extension is over 2 NM',
      'No radio requirement in the Class E extension; needed to enter Class D',
      'Surface-area minimums: 1,000 ft ceiling, 3 SM (91.155(c)-(d))',
      'Part-time tower: extensions follow the surface area (E stays E, G becomes G)',
    ],
    followUps: ['Ceiling 800 overcast, you\'re inside the extension at 600 AGL. Legal?'],
    refs: [aim('3-2-5'), c('91.155'), c('91.129'), CS],
  },
  {
    id: 'db-airspace-straight-up',
    kind: 'oral',
    codes: ['PA.I.E.K1', 'PA.I.E.K2', 'PA.I.E.S1'],
    level: 2,
    setup:
      'The examiner puts a pencil on a small nontowered airport inside a magenta vignette, under a Class B shelf whose floor is 3,000 MSL and whose ceiling is 10,000 MSL. Field elevation is about 500 feet.',
    q: 'Draw a line straight up from the runway to space. Name every airspace you pass through, where each boundary is, and what you need to enter each.',
    answer:
      "From the surface to 700 feet AGL, about 1,200 MSL here, Class G, because the vignette says Class E starts at 700 AGL. Then Class E from 1,200 MSL up to the Class B floor at 3,000 MSL. Then Class B from 3,000 to 10,000 MSL: I need an ATC clearance to enter, a two-way radio, a Mode C transponder and ADS-B Out. Above 10,000 MSL I'm back in Class E up to, but not including, 18,000 MSL, with the bigger cloud clearances and 5 miles visibility, and oxygen to think about. From 18,000 MSL up to and including FL600, Class A: IFR only, so not for me. Above FL600 it's Class E again. Along the way the weather minimums change at each boundary and the 250-knot limit stops applying at 10,000. Equipment too: if this field is inside the 30-NM Mode C veil, as is usual under a Class B shelf, a Mode C transponder and ADS-B Out are required from the surface to 10,000 MSL even outside the Class B, and in Class E at and above 10,000 MSL they're required again (except within 2,500 feet of the ground). The pattern here is in Class G under 700 AGL, so its own day and night minimums apply.",
    keyPoints: [
      'Class G surface to 700 AGL (vignette), then Class E',
      'Class B floor to ceiling: clearance, radio, Mode C, ADS-B Out',
      'Class E above Class B to 18,000 MSL (not including)',
      'Class A 18,000 MSL to FL600, IFR only; Class E above FL600',
      'Weather minimums and equipment change at each boundary (Mode C veil; ADS-B at and above 10,000 MSL)',
    ],
    followUps: ['What are the weather minimums at 2,000 MSL here, and at 11,000 MSL?'],
    refs: [aim('3-2-2'), aim('3-2-3'), aim('3-2-6'), aim('3-3-1'), c('91.155'), c('91.215'), c('91.225')],
  },
  {
    id: 'db-airspace-satr',
    kind: 'oral',
    codes: ['PA.I.E.S3', 'PA.I.E.K3'],
    level: 2,
    setup:
      'Planning a sightseeing flight, you find a boundary on the sectional and terminal area chart labeled as a special flight rules area along a river corridor near a big city.',
    q: 'What is an SFRA or SATR area, where are its rules, and how do you prepare to fly it?',
    answer:
      "Special air traffic rules are in 14 CFR Part 93, which lists the areas they apply to, such as the Washington, DC area, the Los Angeles International area, the Grand Canyon, and the Hudson River and East River exclusion in New York. The AIM (3-5-7) explains that a Special Flight Rules Area is airspace of defined dimensions where Part 93's rules apply unless ATC authorizes otherwise, and that not every Part 93 area is an SFRA, but the special rules apply to all of them. SFRAs are shown on sectionals, terminal area charts and helicopter route charts. To prepare, I read the Part 93 subpart for that area and the chart's notes, and use the FAA Safety website resources the AIM points to: required altitudes, routes and reporting points, frequencies for self-announcing, speed limits, any required training, and any equipment or transponder requirements it sets. Then I fly it exactly as published, because the rules exist where traffic is dense and separation is thin.",
    keyPoints: [
      'Rules are in 14 CFR Part 93; examples of areas',
      'SFRA = defined airspace where Part 93 rules apply unless ATC authorizes (AIM 3-5-7)',
      'Depicted on sectionals, TACs and helicopter route charts',
      'Read the subpart, chart notes and FAA Safety resources before flying',
      'Altitudes, routes, reporting points, frequencies, speeds, training',
    ],
    followUps: ['Which SFRA requires special training before you fly VFR near it, and within what distance?'],
    refs: [aim('3-5-7'), { k: 'cfrPart', p: '93' }, acs('PA.I.E.S3')],
  },
  {
    id: 'db-chart-victor-airway',
    kind: 'mc',
    codes: ['PA.I.E.K1', 'PA.I.E.K2'],
    level: 1,
    q: 'Your route crosses a Victor airway. What airspace is the airway, vertically and laterally?',
    choices: [
      'Class E, from 1,200 feet AGL up to but not including 18,000 MSL, 4 NM either side of the centerline',
      'Class G below 18,000 MSL; airways are only lines for IFR navigation',
      'Class E from the surface to 14,500 MSL, 8 NM either side of the centerline',
      'Class A, because airways are reserved for IFR traffic',
    ],
    answer: 0,
    why:
      "AIM 3-2-6: Federal airways are Class E airspace areas and, unless otherwise specified, extend from 1,200 feet AGL up to but not including 18,000 MSL. AIM 5-3-5 gives the width as 4 NM each side of the centerline. It matters to a VFR pilot because IFR traffic concentrates along the airway, and 91.303 bans aerobatic flight within 4 NM of a Federal airway's centerline.",
    refs: [aim('3-2-6'), aim('5-3-5'), c('91.303')],
  },
]

// ── The examiner's scenario and the flight itself ──────────────────────────
const scenarioAndFlight: Question[] = [
  {
    id: 'db-xc-scenario-built-to-break',
    kind: 'oral',
    codes: ['PA.I.D.S1', 'PA.I.D.R6', 'PA.I.F.S1', 'PA.I.D.R4'],
    level: 3,
    poh: true,
    setup:
      'The examiner\'s assigned trip: you and two friends fly to an airport 90 NM away, pick up a third friend and her bags, and continue 110 NM to a coastal airport. With four adults and bags at maximum gross weight, your weight and balance leaves room for only part of the fuel, and the second leg would land below your reserve.',
    q: 'Do you plan the trip as assigned, or change it? What do you present?',
    answer:
      "Both. I plan it exactly as assigned, so the examiner sees the weight and balance, the performance and the fuel numbers, and I show where it breaks: legal or not, it lands below my reserve. Then I make the PIC decision, because the scenario is built to see whether I'll trade fuel for payload. My options: leave the bags or ship them, fly the fourth friend on a separate trip, add a fuel stop between the pickup and the coast, or change the route. What I won't do is fly at the gross weight limit with a planned reserve below my minimum and a partial fuel load I can't measure accurately; a few gallons short is how fuel-exhaustion accidents happen. I'd also check the CG for each leg, since fuel burns off and passengers change seats. And if the friends press, that's external pressure, and the answer stays the same.",
    keyPoints: [
      'Plans it as assigned and shows where it fails',
      'Never trades the fuel reserve for payload',
      'Options: fewer people or bags, fuel stop, different route',
      'Partial fuel is hard to measure; plan conservatively',
      'CG checked for each leg; resists external pressure',
    ],
    followUps: [
      'With the fuel stop, what changes in your performance numbers at the second airport?',
      'What is the legal minimum fuel for this day VFR trip, and what is yours?',
    ],
    refs: [c('91.151'), c('91.103'), PHAK('Ch 10 Weight and Balance'), RMH, POH],
  },
  {
    id: 'db-xc-engine-quits-here',
    kind: 'oral',
    codes: ['PA.I.D.K2', 'PA.IX.B.R1', 'PA.IX.B.K2a', 'PA.VI.C.K1'],
    level: 3,
    poh: true,
    setup:
      'The examiner puts a finger on your sectional, halfway along a leg over forest and lakes. You planned 4,500 feet MSL; the ground there is about 1,000 feet. For this scenario assume a glide ratio of about 9 to 1 (your POH has the real number).',
    q: '"Your engine just quit, right here. Where are you going?"',
    answer:
      "First the airplane: best glide speed from the POH, trimmed, and turn toward the best option, before any troubleshooting. Then the options. I have about 3,500 feet above the ground, so in still air about 3,500 times 9, roughly 31,500 feet, a bit over 5 NM, less into a headwind and more downwind. So no airport is in reach here; I'd pick the best field or road-free clearing I can reach with margin, or a shoreline rather than open water. That's why I chose this route and altitude in planning: 91.103 requires that I know the alternatives, and the ACS asks me to plan altitude with glide distance in mind. Then the flow: restart attempt per the checklist (fuel selector, mixture, carb heat, mags, primer), a MAYDAY on the frequency I'm on or 121.5, squawk 7700 unless I'm already on an assigned code, brief the passengers, and secure the airplane before touchdown. If this leg worries the examiner, my answer is to fly higher or route along the highway that has fields.",
    keyPoints: [
      'Best glide and a turn toward the best option first',
      'Glide math from height above ground, adjusted for wind',
      'Planned route and altitude with glide distance in mind',
      'Restart checklist, MAYDAY, 7700, brief passengers, secure',
      'Would change altitude or route if a leg has no options',
    ],
    followUps: [
      'Best glide or minimum sink here, and why?',
      'How does a 20-knot headwind change your choice?',
    ],
    refs: [acs('PA.I.D.K2'), c('91.103'), AFH('Ch 18 Emergency Procedures'), POH],
  },
  {
    id: 'db-oral-dont-know',
    kind: 'oral',
    codes: ['PA.I.H.K4', 'PA.I.A.K1'],
    level: 2,
    q: 'Halfway through the oral the examiner asks something you genuinely don\'t know. What do you do?',
    answer:
      "Say so, and then show I can find it, which is a pilot skill in its own right. \"I'm not sure; I'd look that up in the AIM\" or \"in the POH,\" and then I go to the right FAA source and read the answer, not a web search. The ACS lists references for every task, and single-pilot resource management means using all the resources available, so knowing where an answer lives is part of the test. What I don't do is guess with confidence or talk around it, because a wrong answer stated as fact is worse than an honest 'let me check.' It can't be every answer, though; the examiner has to see that I know the core material without looking it up. After I find it, I tie it back to the scenario we're discussing.",
    keyPoints: [
      'Admits it plainly; no confident guessing',
      'Names the right FAA source and finds it',
      'Using resources is part of SRM; ACS lists each task\'s references',
      'Not for every question; core knowledge must be known',
      'Ties the answer back to the scenario',
    ],
    followUps: ['Where would you look for the VFR cloud clearances? For your airplane\'s maximum crosswind?'],
    refs: [acs('PA.I.H.K4'), PHAK('Ch 2 Aeronautical Decision-Making'), RMH],
  },
  {
    id: 'db-divert-wrong-frequency',
    kind: 'oral',
    codes: ['PA.VI.C.R2', 'PA.III.A.K1', 'PA.III.A.R1', 'PA.III.B.K1'],
    level: 3,
    setup:
      'Mid-route, the examiner says they feel sick and asks you to divert to a nontowered airport 15 miles away. Heading, time and fuel done, you tune what you believe is the CTAF and make your 10-mile call. Nobody answers, and the frequency is dead silent, on a Saturday at a field with a flight school.',
    q: 'What does the silence tell you, and what do you do before you join the pattern?',
    answer:
      "Silence at a busy field is a clue, not good news. Before I assume the pattern is empty I verify the frequency: the CTAF in the airport's data block on the sectional or in the Chart Supplement, and I compare it digit by digit with what I set, decimals included. A slip of one digit means every call I've made went to the wrong place and nobody in the pattern knows I'm coming. Then I make my calls on the right frequency, listen before I enter, and scan harder, because at a nontowered airport see-and-avoid and the CTAF calls are the whole system. Radios aren't required there by rule, but the AIM's recommended traffic advisory practices and the ACS's 'make radio calls as appropriate' both expect them. The bigger lesson is workload: a diversion is exactly when frequencies get fat-fingered, so I read back and cross-check every frequency I set while heads-down.",
    keyPoints: [
      'Treats silence at a busy field as a warning sign',
      'Verifies the CTAF on the chart and in the Chart Supplement, digit by digit',
      'Re-announces on the right frequency and listens before entering',
      'Heightened scan; see-and-avoid at nontowered fields',
      'Diversion workload breeds frequency errors; cross-check every one',
    ],
    followUps: ['If this were a Class D airport, what would the wrong frequency have meant?'],
    refs: [aim('4-1-9'), CS, acs('PA.VI.C'), AFH('Ch 8 Airport Traffic Patterns')],
  },
  {
    id: 'db-ride-new-model-before-test',
    kind: 'oral',
    codes: ['PA.I.A.R2', 'PA.I.G.K1', 'PA.I.F.R2', 'PA.I.F.S1'],
    level: 3,
    poh: true,
    setup:
      'You trained in a two-seat trainer. Two weeks before the checkride your school says you\'ll take the test in a four-seat model you\'ve flown three times.',
    q: 'Is that legal, and what do you do with those two weeks?',
    answer:
      "Legal, if it's the same category and class and needs no complex, high-performance or tailwheel endorsement. The risk is the unfamiliar airplane, which the ACS names as a risk element. The ACS also says the examiner tests my knowledge of the systems installed and operative in the airplane I bring, so I study that POH, not the old one: its limitations and V-speeds, fuel system, electrical system, flaps (electric or manual, and what I do if they fail), and any avionics and autopilot. I redo the weight and balance and performance with this airplane's empty weight and charts, because the scenario numbers change completely. In the air I fly the maneuvers and all the landings in it until they're consistent, including short and soft field, with its different sight picture and speeds, and an engine failure and a no-flap landing. If two weeks isn't enough to get it to the standard, I move the date; that's ADM, not weakness.",
    keyPoints: [
      'Legal if same category/class and no extra endorsement',
      'Unfamiliar aircraft is an ACS risk element',
      'Examiner tests the systems of the airplane you bring (ACS Appendix 3)',
      'Redo W&B and performance from this airplane\'s POH and records',
      'Fly the maneuvers in it until consistent; move the date if not ready',
    ],
    followUps: ['Name three systems differences between your old trainer and this one that change a checklist.'],
    refs: [acs('PA.I.A.R2'), c('61.31'), PHAK('Ch 7 Aircraft Systems'), POH],
  },
  {
    id: 'db-ride-moved-heavier-examiner',
    kind: 'oral',
    codes: ['PA.I.F.S1', 'PA.I.F.K2a', 'PA.II.A.R3', 'PA.I.D.S2'],
    level: 3,
    poh: true,
    setup:
      'Your checkride moves at the last minute to a mountain airport you have never flown into, thousands of feet higher than home. The new examiner weighs more than the first, and with full tanks you\'d be over maximum gross weight, so you plan partial fuel. The morning of the ride, the FBO tops off both tanks anyway.',
    q: 'What do you do?',
    answer:
      "I don't take off over gross: the weight limit in the AFM is a limitation under 91.9, and a heavy airplane at a high, hot airport is exactly where the takeoff distance and climb run out. So the extra fuel comes out, by having the FBO defuel it, or I wait and re-plan, and I sump and confirm the quantity myself before flight. Then I rework everything for that field: weight and balance at the real loading, takeoff and landing distances and climb at the density altitude I'll actually see, leaning for the runup and takeoff per the POH. And because the place is new to me, I study the Chart Supplement entry, NOTAMs, the airport diagram and hot spots, pattern altitude and direction, terrain and the local practice area. If I can, I fly there with my instructor first. If the numbers or my comfort don't work, rescheduling is a perfectly good decision, and saying so is ADM, not weakness.",
    keyPoints: [
      'Never over max gross; defuel or re-plan (91.9 limitations)',
      'Recompute W&B and performance at the new field\'s density altitude',
      'Leaning and power per POH at high density altitude',
      'Study the unfamiliar airport: Chart Supplement, NOTAMs, diagram, terrain',
      'Visit first if possible; rescheduling is a valid PIC call',
    ],
    followUps: ['How would you confirm how much fuel is really in the tanks after a partial fueling?'],
    refs: [c('91.9'), c('91.103'), PHAK('Ch 11 Aircraft Performance'), CS, POH],
  },
  {
    id: 'db-fly-how-many-go-arounds',
    kind: 'oral',
    codes: ['PA.IV.N.R1', 'PA.IV.N.K1', 'PA.IV.F.R3a', 'PA.IV.B.R3a'],
    level: 3,
    q: 'On the short-field landing you float, so you go around and nail the second one. Is that a failure? What if it takes three tries, or you go around on every landing type?',
    answer:
      "One timely go-around is the ACS working as written: every landing task says to execute a timely go-around if the approach can't be made within the tolerances, and 61.43 grades sound judgment. Forcing the airplane onto the runway to save the checkride is the real failure. But a go-around doesn't erase the task. The examiner still needs to see me select a point, fly a stabilized approach at the right speed, and touch down within the standard. If I keep going around because I keep setting up the same unstable approach in benign conditions, that's consistently exceeding tolerances and failing to correct, which the ACS lists as unsatisfactory. So the honest answer: go around whenever it isn't right, then fix the cause on the next one, for example by planning the descent earlier or using a slip or more flaps sooner, rather than repeating the same approach.",
    keyPoints: [
      'A timely go-around is required by the landing tasks, not penalized',
      'Forcing a landing is the real failure; sound judgment (61.43(a)(4))',
      'The task still has to be shown within the standard',
      'Repeating the same unstable approach = consistently out of tolerance',
      'Fix the cause before the next approach',
    ],
    followUps: ['What specifically will you change on the second short-field approach?'],
    refs: [acs('PA.IV.F.S12'), acs('PA.IV.N'), c('61.43'), AFH('Ch 9 Approaches and Landings')],
  },
  {
    id: 'db-fly-touchdown-windows',
    kind: 'mc',
    codes: ['PA.IV.F.K1', 'PA.IV.B.K1', 'PA.IV.M.K1'],
    level: 2,
    q: 'The examiner names the first touchdown-zone stripe as your point. Per the ACS skill standards, which touchdown is acceptable?',
    choices: [
      'Short-field landing: 150 feet beyond the point',
      'Short-field landing: 30 feet before the point',
      'Short-field landing: 300 feet beyond the point, if the floating was smooth',
      'Normal landing: 450 feet beyond the point',
    ],
    answer: 0,
    why:
      'The short-field standard (PA.IV.F.S10) is on the point or within 200 feet beyond it, with minimum float, so short of the point is outside it and so is 300 feet long. Normal landings and forward slips to a landing allow within 400 feet beyond or on the point (PA.IV.B.S10, PA.IV.M.S8). Every landing task also requires a timely go-around when the approach can\'t be made within those tolerances, which is the right move when you see the float carrying you past the window.',
    refs: [acs('PA.IV.F.S10'), acs('PA.IV.B.S10'), acs('PA.IV.M.S8')],
  },
  {
    id: 'db-perf-crosswind-quick-math',
    kind: 'mc',
    codes: ['PA.I.F.S2', 'PA.IV.A.R2a', 'PA.I.F.K1'],
    level: 2,
    q: 'You\'re landing runway 27. The ATIS wind is 300 at 20 knots. About what are the crosswind and headwind components?',
    choices: [
      'About 10 knots crosswind and 17 knots headwind',
      'About 17 knots crosswind and 10 knots headwind',
      'About 20 knots crosswind and no headwind',
      'About 7 knots crosswind and 13 knots headwind',
    ],
    answer: 0,
    why:
      'The wind is 30° off the runway. The crosswind is the wind speed times the sine of that angle (sin 30° = 0.5, so 10 knots) and the headwind is the wind speed times the cosine (cos 30° ≈ 0.87, so about 17 knots). The crosswind component chart in the PHAK and most POHs gives the same answer. A quick rule: 30° off gives about half the wind as crosswind, 45° about 0.7, 60° about 0.9. Swapping the two components is the classic slip. ATIS winds are magnetic, like the runway number, so no variation correction is needed here.',
    refs: [PHAK('Ch 11 Aircraft Performance'), POH],
  },
]

// ── Small gaps examiners like to probe ─────────────────────────────────────
const smallGaps: Question[] = [
  {
    id: 'db-log-what-must-be-logged',
    kind: 'mc',
    codes: ['PA.I.A.K1'],
    level: 2,
    q: 'Once you hold a private certificate, which flight time does 61.51(a) require you to record?',
    choices: [
      'Only time used to meet the requirements for a certificate, rating or flight review, and time used to meet recent flight experience',
      'Every flight you act as pilot in command',
      'Every flight, including time as a passenger in a light airplane',
      'Nothing; logging is optional for certificated pilots',
    ],
    answer: 0,
    why:
      "61.51(a) requires you to document training and aeronautical experience used to meet the requirements for a certificate, rating or flight review, and the experience needed for recent flight experience, such as the 90-day takeoffs and landings. Logging every flight is wise (insurers and future ratings will want it), but it isn't required. 'Nothing' is the trap answer: you can't prove passenger currency or a flight review without the entries.",
    refs: [c('61.51'), c('61.57')],
  },
  {
    id: 'db-taxi-instrument-check',
    kind: 'oral',
    codes: ['PA.I.G.K1h', 'PA.VIII.A.K1c', 'PA.VIII.A.K1a'],
    level: 2,
    q: 'What do you check on the flight instruments before takeoff, and what do the taxi turns tell you?',
    answer:
      "Before moving: the altimeter set to the current altimeter setting should read field elevation; the PHAK says if it's off by more than 75 feet it should go to a repair station. The vertical speed indicator should read near zero, and if it doesn't, that reading becomes my zero. The airspeed indicator should read zero, unless a strong wind is blowing into the pitot tube. Gyros: I listen for abnormal sounds as they spool up and check the attitude indicator has erected with no flags. In the taxi turns: the turn coordinator shows a turn in the right direction while the ball moves to the outside, opposite the turn; the heading indicator turns the right way with normal precession, and I set it to the compass; the compass swings freely. Then on the takeoff roll I confirm the airspeed comes alive at an appropriate rate. A problem found on the ground is far cheaper than one found in the air.",
    keyPoints: [
      'Altimeter: within 75 ft of field elevation with the current setting',
      'VSI near zero (or use its reading as zero); ASI zero',
      'Gyros spool up quietly; attitude indicator erect, no flags',
      'Taxi turns: turn coordinator correct, ball opposite; heading indicator correct, set to compass',
      'Airspeed alive early on the takeoff roll',
    ],
    followUps: ['Your altimeter reads 120 feet high with the current setting. Can you go?'],
    refs: [PHAK('Ch 8 Flight Instruments'), acs('PA.VIII.A.K1')],
  },
  {
    id: 'db-wx-oat-tells-stability',
    kind: 'oral',
    codes: ['PA.I.C.K3a', 'PA.I.C.R2c', 'PA.I.C.K3c'],
    level: 3,
    q: 'What instrument in your airplane can tell you the air is unstable, and how?',
    answer:
      "The outside air temperature gauge, but only together with the altimeter, which is the trick in the question: one reading tells me nothing, the change with altitude tells me the lapse rate. On a climb I note the temperature every thousand feet. The PHAK gives the average lapse rate as about 2°C per 1,000 feet and the dry adiabatic rate as 3°C per 1,000. If the air around me is cooling at close to the dry adiabatic rate or faster, a parcel of rising air stays as warm as or warmer than its surroundings and keeps rising: unstable, so I expect cumulus, bumps and possibly buildups later. If the temperature stops falling or rises with altitude, that's an inversion: stable, smooth, often hazy, with possible wind shear at its boundary. I'd cross-check what I'm seeing against the clouds, PIREPs and the forecast.",
    keyPoints: [
      'OAT plus altimeter = observed lapse rate',
      'Average about 2°C per 1,000 ft; dry adiabatic 3°C per 1,000 ft',
      'Fast cooling with height = unstable; warming = inversion, stable',
      'Ties it to clouds, turbulence, haze and shear',
    ],
    followUps: ['What weather comes with an inversion near the ground on a calm morning?'],
    refs: [PHAK('Ch 12 Weather Theory'), PHAK('Ch 8 Flight Instruments'), { k: 'hb', id: 'FAA-H-8083-28' }],
  },
]

export const debriefs: Bank = {
  name: 'debriefs',
  questions: [...theRide, ...documents, ...airworthiness, ...regsGotchas, ...charts, ...scenarioAndFlight, ...smallGaps],
}
