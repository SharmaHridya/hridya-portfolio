/** Shared between scripted camera moves and the first-person controller: while `busy`, FirstPerson leaves the camera
 *  alone; `resync` asks it to re-read yaw/pitch from wherever the scripted move left the camera. */
export const camLock = { busy: false, resync: false }
