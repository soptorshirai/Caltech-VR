import * as THREE from 'three'
import { createAthenaeum } from './athenaeum.js'
import { createBeckmanAuditorium } from './beckman-auditorium.js'
import { createBeckmanInstitute } from './beckman-institute.js'
import { createCahillCenter } from './cahill-center.js'
import { createCaltechHall } from './caltech-hall.js'
import { createFlemingHouse } from './fleming-house.js'
import { createGates } from './gates.js'
import { createHameetmanCenter } from './hameetman-center.js'
import { createHouse } from './house.js'
import { HOUSES } from './houses.js'
import { createKerckhoff } from './kerckhoff.js'
import { createLilyPonds } from './lily-ponds.js'
import { createTurtlePond } from './turtle-pond.js'

const POND = [10, 86] // x, z
const POND_DISTANCE = 220 // meters

const MODELS = {
  athenaeum: createAthenaeum,
  'beckman-auditorium': createBeckmanAuditorium,
  'beckman-institute': createBeckmanInstitute,
  'cahill-center': createCahillCenter,
  'caltech-hall': createCaltechHall,
  'fleming-house': createFlemingHouse,
  'hameetman-center': createHameetmanCenter,
  kerckhoff: createKerckhoff,
}
for (const house of HOUSES) MODELS[house.name] = (...args) => createHouse(house, ...args)

/** Detailed models, for the places that have one. */
export function createLandmarks(campus, heightAt) {
  const group = new THREE.Group()
  for (const b of campus.buildings) if (b.landmark) group.add(MODELS[b.landmark](b, heightAt))
  const pond = createTurtlePond(campus, heightAt)
  const gates = createGates(campus, heightAt)
  const lilies = createLilyPonds(heightAt)
  group.add(pond, gates.group, lilies.group)
  return {
    group,
    gates: gates.gates,
    /** The pond is small but very detailed, and lies low. From far away it is not worth drawing. */
    update({ x, z }, time) {
      pond.visible = Math.hypot(x - POND[0], z - POND[1]) < POND_DISTANCE
      gates.update({ x, z }, time)
      lilies.update({ x, z })
    },
  }
}
