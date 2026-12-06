/** Every question bank. Add a file here and the harness checks it against the ACS. */
import type { Bank } from '../types'
import { regs } from './regs'
import { weatherXc } from './weather-xc'
import { aircraftHuman } from './aircraft-human'
import { groundOps } from './ground-ops'
import { airwork } from './airwork'
import { student } from './student'
import { debriefs } from './debriefs'
import { mockOrals } from './mock-orals'

export const BANKS: Bank[] = [student, regs, weatherXc, aircraftHuman, groundOps, airwork, debriefs, mockOrals]
