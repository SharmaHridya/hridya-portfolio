import { useGLTF } from '@react-three/drei'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

// The library's models. Unpacking them happens in the background, not on the page itself.

let ready = false
type Args = Parameters<typeof useGLTF.preload>
const how: [Args[1], Args[2], Args[3]] = [
  false,
  false,
  (loader) => {
    if (!ready) MeshoptDecoder.useWorkers(2)
    ready = true
    loader.setMeshoptDecoder(MeshoptDecoder as unknown as Parameters<typeof loader.setMeshoptDecoder>[0])
  },
]

export const useModel = (url: string) => useGLTF(url, ...how)
export const preloadModel = (url: string) => useGLTF.preload(url, ...how)
