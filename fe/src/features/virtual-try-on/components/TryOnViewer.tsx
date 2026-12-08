import { useCallback, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { Loader2, RotateCcw, RefreshCw } from 'lucide-react'
import {
  DEFAULT_GARMENT_TRANSFORM,
  resolveGarmentKind,
  type AvatarGender,
  type AvatarPosePayload,
  type GarmentKind,
  type GarmentSlotKey,
  type GarmentTransformConfig,
  type GlbConfigPayload,
} from '../types/tryOn.types'

interface TryOnViewerProps {
  gender: AvatarGender
  glbUrl?: string | null
  productName?: string
  category?: string
  selectedSize?: string
  activeColor?: string
  hideSizeBadge?: boolean
  glbConfig?: GlbConfigPayload | null
  avatarPose?: AvatarPosePayload | null
  initialAutoRotate?: boolean
  viewerHeightClass?: string
}

const FIXED_AVATAR_HEIGHT = 1.7

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180
}

interface AvatarRigCache {
  rawBox: THREE.Box3
  isRawTPose: boolean
  meshes: Array<{
    mesh: THREE.Mesh
    modelSpacePos: Float32Array
    invMeshMatrix: THREE.Matrix4
  }>
}

function buildAvatarRigCache(model: THREE.Object3D): AvatarRigCache {
  model.scale.set(1, 1, 1)
  model.position.set(0, 0, 0)
  model.updateMatrixWorld(true)

  const rawBox = new THREE.Box3().setFromObject(model)
  const size = new THREE.Vector3()
  rawBox.getSize(size)
  const height = Math.max(size.y, 0.001)

  let highArmVerts = 0
  const tmpWorld = new THREE.Vector3()
  const meshes: AvatarRigCache['meshes'] = []

  model.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return
    const mesh = child as THREE.Mesh
    const pos = mesh.geometry.getAttribute('position')
    if (!pos) return

    const modelSpacePos = new Float32Array(pos.count * 3)
    for (let i = 0; i < pos.count; i++) {
      tmpWorld.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)
      modelSpacePos[i * 3] = tmpWorld.x
      modelSpacePos[i * 3 + 1] = tmpWorld.y
      modelSpacePos[i * 3 + 2] = tmpWorld.z
      if (Math.abs(tmpWorld.x) > 0.32 * height && tmpWorld.y > rawBox.min.y + 0.74 * height) {
        highArmVerts++
      }
    }

    meshes.push({
      mesh,
      modelSpacePos,
      invMeshMatrix: mesh.matrixWorld.clone().invert(),
    })
  })

  return {
    rawBox,
    isRawTPose: size.x / height >= 0.78 && highArmVerts >= 40,
    meshes,
  }
}

/**
 * Biến dạng khớp tĩnh (Vai, Khuỷu tay, Hông) trong hệ tọa độ model chuẩn (scale=1)
 * dựa trên snapshot đỉnh gốc nên không bao giờ bị sai lệch khi resize avatar.
 */
function applyAvatarJointPose(cache: AvatarRigCache, pose?: AvatarPosePayload | null) {
  const { rawBox, isRawTPose, meshes } = cache
  const size = new THREE.Vector3()
  rawBox.getSize(size)
  const height = Math.max(size.y, 0.001)

  const targetShoulderDeg = pose?.shoulder_angle ?? 50
  const targetElbowDeg = pose?.elbow_angle ?? 10
  const targetHipDeg = pose?.hip_angle ?? 0

  // Avatar Nữ gốc ở tư thế T-pose (0°), Avatar Nam gốc ở tư thế A-pose (~41.5°)
  const restShoulderDeg = isRawTPose ? 0 : 41.5
  const deltaShoulderRad = degToRad(targetShoulderDeg - restShoulderDeg)
  const elbowRad = degToRad(targetElbowDeg)
  // Avatar Nữ có khớp hông cao hơn (0.53h), 2 chân khép sát nên chỉ cho mở rộng / khép tối đa -3° để không chạm nhau
  const effectiveHipDeg = isRawTPose ? Math.max(-3, targetHipDeg) : targetHipDeg
  const hipRad = degToRad(effectiveHipDeg)

  const shoulderAbsX = (isRawTPose ? 0.095 : 0.105) * height
  const armStartAbsX = (isRawTPose ? 0.082 : 0.105) * height
  const blendWidth = 0.042 * height
  const minArmY = isRawTPose ? rawBox.min.y + 0.72 * height : rawBox.min.y + 0.51 * height
  const maxArmY = rawBox.min.y + 0.86 * height
  const shoulderY = isRawTPose ? rawBox.min.y + 0.806 * height : rawBox.min.y + 0.79 * height
  const elbowDistThreshold = 0.175 * height
  const elbowBlendSpan = 0.05 * height

  const hipY = rawBox.min.y + (isRawTPose ? 0.53 : 0.48) * height
  const hipAbsX = (isRawTPose ? 0.036 : 0.048) * height
  const hipBlendSpan = 0.08 * height
  const crotchY = hipY - 0.045 * height

  const tmpPos = new THREE.Vector3()

  for (const entry of meshes) {
    const { mesh, modelSpacePos, invMeshMatrix } = entry
    const pos = mesh.geometry.getAttribute('position')
    if (!pos) continue

    for (let i = 0; i < pos.count; i++) {
      let wx = modelSpacePos[i * 3]
      let wy = modelSpacePos[i * 3 + 1]
      let wz = modelSpacePos[i * 3 + 2]

      const absX = Math.abs(wx)
      const signX = wx >= 0 ? 1 : -1

      // 1) Khớp Vai & Khuỷu tay
      const inArmBand = absX > armStartAbsX && wy > minArmY && wy < maxArmY

      if (inArmBand && (Math.abs(deltaShoulderRad) > 0.001 || Math.abs(elbowRad) > 0.001)) {
        const linearT = Math.min(1, Math.max(0, (absX - armStartAbsX) / blendWidth))
        const smoothT = linearT * linearT * (3 - 2 * linearT)

        const pivotX = signX * shoulderAbsX
        let dx = wx - pivotX
        let dy = wy - shoulderY
        let dz = wz

        if (Math.abs(deltaShoulderRad) > 0.001) {
          const rotAngle = -signX * deltaShoulderRad * smoothT
          const cosA = Math.cos(rotAngle)
          const sinA = Math.sin(rotAngle)
          const nx = dx * cosA - dy * sinA
          const ny = dx * sinA + dy * cosA
          dx = nx
          dy = ny
        }

        const armSpan = Math.hypot(dx, dy)
        if (armSpan > elbowDistThreshold && Math.abs(elbowRad) > 0.001) {
          const et = Math.min(1, (armSpan - elbowDistThreshold) / elbowBlendSpan)
          const eSmooth = et * et * (3 - 2 * et)
          const eAngle = elbowRad * eSmooth
          const dirX = dx / Math.max(armSpan, 0.001)
          const dirY = dy / Math.max(armSpan, 0.001)
          const foreLen = armSpan - elbowDistThreshold
          const elbowWorldX = dirX * elbowDistThreshold
          const elbowWorldY = dirY * elbowDistThreshold
          const cosE = Math.cos(eAngle)
          const sinE = Math.sin(eAngle)
          dx = elbowWorldX + dirX * foreLen * cosE
          dy = elbowWorldY + dirY * foreLen * cosE + foreLen * sinE * 0.25
          dz += foreLen * sinE
        }

        wx = pivotX + dx
        wy = shoulderY + dy
        wz = dz
      } else if (wy < hipY && absX > 0.001 * height && Math.abs(hipRad) > 0.001) {
        // 2) Khớp Hông: làm mượt vùng bẹn để không rách đường may giữa, còn từ đùi xuống bàn chân xoay đồng nhất
        const ht = Math.min(1, Math.max(0, (hipY - wy) / hipBlendSpan))
        let hSmooth = ht * ht * (3 - 2 * ht)
        if (wy > crotchY) {
          const crotchFade = Math.min(1, absX / (0.018 * height))
          hSmooth *= crotchFade
        }
        const hPivotX = signX * hipAbsX
        const dx = wx - hPivotX
        const dy = wy - hipY
        const legAngle = signX * hipRad * hSmooth
        const cosH = Math.cos(legAngle)
        const sinH = Math.sin(legAngle)
        wx = hPivotX + dx * cosH - dy * sinH
        wy = hipY + dx * sinH + dy * cosH
      }

      tmpPos.set(wx, wy, wz).applyMatrix4(invMeshMatrix)
      pos.setXYZ(i, tmpPos.x, tmpPos.y, tmpPos.z)
    }

    pos.needsUpdate = true
    mesh.geometry.computeVertexNormals()
    mesh.geometry.computeBoundingBox()
    mesh.geometry.computeBoundingSphere()
  }
}

interface SliceMetrics {
  width: number
  depth: number
  centerX: number
  centerZ: number
}

function measureCoreSlice(
  root: THREE.Object3D,
  yMin: number,
  yMax: number,
  maxAbsX: number
): SliceMetrics | null {
  root.updateMatrixWorld(true)
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  let count = 0
  const v = new THREE.Vector3()

  root.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return
    const mesh = child as THREE.Mesh
    const pos = mesh.geometry.getAttribute('position')
    if (!pos) return
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)
      if (v.y < yMin || v.y > yMax || Math.abs(v.x) > maxAbsX) continue
      if (v.x < minX) minX = v.x
      if (v.x > maxX) maxX = v.x
      if (v.z < minZ) minZ = v.z
      if (v.z > maxZ) maxZ = v.z
      count++
    }
  })

  if (count < 10) return null
  return {
    width: Math.max(0.05, maxX - minX),
    depth: Math.max(0.05, maxZ - minZ),
    centerX: (minX + maxX) / 2,
    centerZ: (minZ + maxZ) / 2,
  }
}

function getSlotTransform(
  glbConfig: GlbConfigPayload | null | undefined,
  kind: GarmentKind
): GarmentTransformConfig {
  const slot: GarmentSlotKey = kind === 'lower' ? 'quan' : 'ao'
  const raw = glbConfig?.[slot] ?? (glbConfig?.target === slot ? glbConfig.ao || glbConfig.quan : undefined)
  return {
    position: {
      x: Number(raw?.position?.x ?? DEFAULT_GARMENT_TRANSFORM.position.x),
      y: Number(raw?.position?.y ?? DEFAULT_GARMENT_TRANSFORM.position.y),
      z: Number(raw?.position?.z ?? DEFAULT_GARMENT_TRANSFORM.position.z),
    },
    scale: {
      x: Number(raw?.scale?.x ?? DEFAULT_GARMENT_TRANSFORM.scale.x),
      y: Number(raw?.scale?.y ?? DEFAULT_GARMENT_TRANSFORM.scale.y),
      z: Number(raw?.scale?.z ?? DEFAULT_GARMENT_TRANSFORM.scale.z),
    },
    rotation: {
      x: Number(raw?.rotation?.x ?? DEFAULT_GARMENT_TRANSFORM.rotation.x),
      y: Number(raw?.rotation?.y ?? DEFAULT_GARMENT_TRANSFORM.rotation.y),
      z: Number(raw?.rotation?.z ?? DEFAULT_GARMENT_TRANSFORM.rotation.z),
    },
  }
}

function normalizeAndPlaceGarment(params: {
  garmentPivot: THREE.Group
  garment: THREE.Object3D
  garmentBoxRaw: THREE.Box3
  avatarObj?: THREE.Object3D
  avatarHeight: number
  avatarCenterZ: number
  kind: GarmentKind
  sizeMultiplier: number
  glbConfig?: GlbConfigPayload | null
}) {
  const {
    garmentPivot,
    garment,
    garmentBoxRaw,
    avatarObj,
    avatarHeight,
    avatarCenterZ,
    kind,
    sizeMultiplier,
    glbConfig,
  } = params

  garmentPivot.position.set(0, 0, 0)
  garmentPivot.scale.set(1, 1, 1)
  garmentPivot.rotation.set(0, 0, 0)
  // Phải cập nhật matrixWorld của garmentPivot về đơn vị trước khi đo đỉnh garment
  garmentPivot.updateMatrixWorld(true)
  garment.scale.set(1, 1, 1)
  garment.position.set(0, 0, 0)
  garment.updateMatrixWorld(true)

  const rawSize = new THREE.Vector3()
  const rawCenter = new THREE.Vector3()
  garmentBoxRaw.getSize(rawSize)
  garmentBoxRaw.getCenter(rawCenter)
  const safeHeight = Math.max(rawSize.y, 0.001)

  let baseScaleX = 1
  let baseScaleY = 1
  let baseScaleZ = 1
  let pivotTargetX = 0
  let pivotTargetY = 0
  let pivotTargetZ = avatarCenterZ
  let localOffsetX = -rawCenter.x
  let localOffsetY = -rawCenter.y
  let localOffsetZ = -rawCenter.z

  if (kind === 'lower') {
    const targetHeight = avatarHeight * 0.53 * (1 + (sizeMultiplier - 1) * 0.25)
    const targetTopY = avatarHeight * 0.56
    baseScaleY = targetHeight / safeHeight

    const avatarHips = avatarObj
      ? measureCoreSlice(avatarObj, avatarHeight * 0.42, avatarHeight * 0.56, avatarHeight * 0.16)
      : null
    const garmentWaist = measureCoreSlice(
      garment,
      garmentBoxRaw.min.y + safeHeight * 0.72,
      garmentBoxRaw.max.y,
      rawSize.x * 0.48
    )

    baseScaleX =
      (avatarHips && garmentWaist
        ? Math.max(baseScaleY * 0.85, (avatarHips.width * 1.12) / garmentWaist.width)
        : baseScaleY) * sizeMultiplier
    baseScaleZ =
      (avatarHips && garmentWaist
        ? Math.max(baseScaleY * 0.85, (avatarHips.depth * 1.14) / garmentWaist.depth)
        : baseScaleY) * sizeMultiplier

    pivotTargetX = avatarHips ? avatarHips.centerX : 0
    pivotTargetY = targetTopY - (targetHeight / 2)
    pivotTargetZ = avatarHips ? avatarHips.centerZ : avatarCenterZ
    localOffsetX = -(garmentWaist ? garmentWaist.centerX : rawCenter.x)
    localOffsetY = -(garmentBoxRaw.min.y + garmentBoxRaw.max.y) / 2
    localOffsetZ = -(garmentWaist ? garmentWaist.centerZ : rawCenter.z)
  } else {
    const isDress = kind === 'dress'
    const targetHeight = avatarHeight * (isDress ? 0.6 : 0.335) * (1 + (sizeMultiplier - 1) * 0.3)
    const targetTopY = avatarHeight * 0.862
    baseScaleY = targetHeight / safeHeight

    const avatarTorso = avatarObj
      ? measureCoreSlice(avatarObj, avatarHeight * 0.56, avatarHeight * 0.8, avatarHeight * 0.14)
      : null
    const garmentChest = measureCoreSlice(
      garment,
      garmentBoxRaw.min.y + safeHeight * 0.25,
      garmentBoxRaw.min.y + safeHeight * 0.82,
      rawSize.x * 0.3
    )

    baseScaleX =
      (avatarTorso && garmentChest
        ? Math.max(baseScaleY * 0.88, (avatarTorso.width * 1.16) / garmentChest.width)
        : baseScaleY) * sizeMultiplier
    baseScaleZ =
      (avatarTorso && garmentChest
        ? Math.max(baseScaleY * 0.82, (avatarTorso.depth * 1.18) / garmentChest.depth)
        : baseScaleY) * sizeMultiplier

    pivotTargetX = avatarTorso ? avatarTorso.centerX : 0
    pivotTargetY = targetTopY - (targetHeight / 2)
    pivotTargetZ = avatarTorso ? avatarTorso.centerZ : avatarCenterZ
    localOffsetX = -(garmentChest ? garmentChest.centerX : rawCenter.x)
    localOffsetY = -(garmentBoxRaw.min.y + garmentBoxRaw.max.y) / 2
    localOffsetZ = -(garmentChest ? garmentChest.centerZ : rawCenter.z)
  }

  // Đặt tâm trang phục tại gốc garmentPivot để Scale / Rotation tùy chỉnh luôn xoay quanh tâm áo/quần
  garment.scale.set(baseScaleX, baseScaleY, baseScaleZ)
  garment.position.set(
    localOffsetX * baseScaleX,
    localOffsetY * baseScaleY,
    localOffsetZ * baseScaleZ
  )

  const customCfg = getSlotTransform(glbConfig, kind)
  garmentPivot.position.set(
    pivotTargetX + customCfg.position.x,
    pivotTargetY + customCfg.position.y,
    pivotTargetZ + customCfg.position.z
  )
  garmentPivot.scale.set(
    customCfg.scale.x,
    customCfg.scale.y,
    customCfg.scale.z
  )
  garmentPivot.rotation.set(
    degToRad(customCfg.rotation.x),
    degToRad(customCfg.rotation.y),
    degToRad(customCfg.rotation.z)
  )
  garmentPivot.updateMatrixWorld(true)
}

export function TryOnViewer({
  gender,
  glbUrl,
  productName,
  category,
  selectedSize = 'M',
  activeColor,
  hideSizeBadge = false,
  glbConfig,
  avatarPose,
  initialAutoRotate = true,
  viewerHeightClass = 'h-[460px] sm:h-[560px]',
}: TryOnViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const [loadedAvatarGender, setLoadedAvatarGender] = useState<AvatarGender | null>(null)
  const [loadedGarmentUrl, setLoadedGarmentUrl] = useState<string | null>(null)
  const [errorText, setErrorText] = useState('')
  const [autoRotate, setAutoRotate] = useState(initialAutoRotate)

  const loadingAvatar = loadedAvatarGender !== gender && !errorText
  const loadingGarment = Boolean(glbUrl) && loadedGarmentUrl !== glbUrl && !errorText

  const sceneRefs = useRef<{
    renderer?: THREE.WebGLRenderer
    camera?: THREE.PerspectiveCamera
    controls?: OrbitControls
    stageGroup?: THREE.Group
    avatarObj?: THREE.Object3D
    avatarRigCache?: AvatarRigCache
    garmentPivot?: THREE.Group
    garmentObj?: THREE.Object3D
    garmentRawBox?: THREE.Box3
    avatarHeight: number
    avatarCenterZ: number
  }>({ avatarHeight: FIXED_AVATAR_HEIGHT, avatarCenterZ: 0 })

  const applyBodyAndGarmentTransforms = useCallback(() => {
    const refs = sceneRefs.current
    const targetHeight = FIXED_AVATAR_HEIGHT

    if (refs.avatarObj && refs.avatarRigCache) {
      refs.avatarObj.scale.set(1, 1, 1)
      refs.avatarObj.position.set(0, 0, 0)
      refs.avatarObj.updateMatrixWorld(true)
      applyAvatarJointPose(refs.avatarRigCache, avatarPose)
      refs.avatarObj.updateMatrixWorld(true)

      const posedBox = new THREE.Box3().setFromObject(refs.avatarObj)
      const rawSize = new THREE.Vector3()
      const rawCenter = new THREE.Vector3()
      posedBox.getSize(rawSize)
      posedBox.getCenter(rawCenter)

      const baseScale = targetHeight / Math.max(rawSize.y, 0.001)

      refs.avatarObj.scale.set(baseScale, baseScale, baseScale)
      refs.avatarObj.position.set(
        -rawCenter.x * baseScale,
        -posedBox.min.y * baseScale,
        -rawCenter.z * baseScale
      )
      refs.avatarObj.updateMatrixWorld(true)

      const placedAvatarBox = new THREE.Box3().setFromObject(refs.avatarObj)
      const placedCenter = new THREE.Vector3()
      placedAvatarBox.getCenter(placedCenter)
      refs.avatarHeight = targetHeight
      refs.avatarCenterZ = placedCenter.z
    }

    if (refs.garmentPivot && refs.garmentObj && refs.garmentRawBox) {
      const kind = resolveGarmentKind(category, productName, glbUrl, glbConfig)
      normalizeAndPlaceGarment({
        garmentPivot: refs.garmentPivot,
        garment: refs.garmentObj,
        garmentBoxRaw: refs.garmentRawBox,
        avatarObj: refs.avatarObj,
        avatarHeight: refs.avatarHeight,
        avatarCenterZ: refs.avatarCenterZ,
        kind,
        sizeMultiplier: 1.0,
        glbConfig,
      })
    }
  }, [avatarPose, category, glbConfig, glbUrl, productName])

  const applyTransformsRef = useRef(applyBodyAndGarmentTransforms)
  useEffect(() => {
    applyTransformsRef.current = applyBodyAndGarmentTransforms
    applyBodyAndGarmentTransforms()
  }, [applyBodyAndGarmentTransforms])

  // Khởi tạo Three.js scene 1 lần
  useEffect(() => {
    const container = mountRef.current
    if (!container) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      queueMicrotask(() => {
        setErrorText('Trình duyệt hiện chưa hỗ trợ WebGL để hiển thị mô hình 3D.')
      })
      return
    }

    const width = container.clientWidth || 640
    const height = container.clientHeight || 520
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(width, height)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#f5f4f0')

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 50)
    camera.position.set(0, 1.35, 2.95)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.06
    controls.target.set(0, 0.9, 0)
    controls.minDistance = 1.2
    controls.maxDistance = 5.5
    controls.maxPolarAngle = Math.PI * 0.52
    controls.autoRotate = initialAutoRotate
    controls.autoRotateSpeed = 1.2

    const hemiLight = new THREE.HemisphereLight('#ffffff', '#d6d3cd', 1.3)
    scene.add(hemiLight)

    const keyLight = new THREE.DirectionalLight('#fffaf2', 1.9)
    keyLight.position.set(2.5, 4.2, 3.2)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(1024, 1024)
    keyLight.shadow.camera.near = 0.5
    keyLight.shadow.camera.far = 12
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight('#eef2ff', 0.85)
    fillLight.position.set(-2.5, 2.2, -2.0)
    scene.add(fillLight)

    const stageGroup = new THREE.Group()
    scene.add(stageGroup)

    const pedestalGeo = new THREE.CylinderGeometry(0.68, 0.74, 0.08, 64)
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: '#e5e2dc',
      roughness: 0.75,
      metalness: 0.05,
    })
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat)
    pedestal.position.y = -0.04
    pedestal.receiveShadow = true
    stageGroup.add(pedestal)

    const ringGeo = new THREE.RingGeometry(0.66, 0.685, 64)
    const ringMat = new THREE.MeshBasicMaterial({ color: '#7f0019', side: THREE.DoubleSide })
    const ring = new THREE.Mesh(ringGeo, ringMat)
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.002
    stageGroup.add(ring)

    const floorGeo = new THREE.CircleGeometry(4, 64)
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.14 })
    const floor = new THREE.Mesh(floorGeo, floorMat)
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -0.08
    floor.receiveShadow = true
    stageGroup.add(floor)

    const garmentPivot = new THREE.Group()
    stageGroup.add(garmentPivot)

    sceneRefs.current.renderer = renderer
    sceneRefs.current.camera = camera
    sceneRefs.current.controls = controls
    sceneRefs.current.stageGroup = stageGroup
    sceneRefs.current.garmentPivot = garmentPivot

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      const w = Math.max(200, entry.contentRect.width)
      const h = Math.max(280, entry.contentRect.height)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    })
    resizeObserver.observe(container)

    let frameId = 0
    const animate = () => {
      frameId = window.requestAnimationFrame(animate)
      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      window.cancelAnimationFrame(frameId)
      resizeObserver.disconnect()
      controls.dispose()
      pedestalGeo.dispose()
      pedestalMat.dispose()
      ringGeo.dispose()
      ringMat.dispose()
      floorGeo.dispose()
      floorMat.dispose()
      renderer.dispose()
      sceneRefs.current = { avatarHeight: FIXED_AVATAR_HEIGHT, avatarCenterZ: 0 }
    }
  }, [initialAutoRotate])

  useEffect(() => {
    if (sceneRefs.current.controls) {
      sceneRefs.current.controls.autoRotate = autoRotate
    }
  }, [autoRotate])

  // Nạp Avatar theo giới tính
  useEffect(() => {
    const stage = sceneRefs.current.stageGroup
    if (!stage) return

    let cancelled = false
    const loader = new GLTFLoader()
    const avatarUrl = gender === 'female' ? '/models/avatar-female.glb' : '/models/avatar-male.glb'

    loader.load(
      avatarUrl,
      (gltf) => {
        if (cancelled) return
        if (sceneRefs.current.avatarObj) {
          stage.remove(sceneRefs.current.avatarObj)
        }
        const model = gltf.scene
        model.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh
            mesh.castShadow = true
            mesh.receiveShadow = true
          }
        })
        const rigCache = buildAvatarRigCache(model)

        sceneRefs.current.avatarObj = model
        sceneRefs.current.avatarRigCache = rigCache
        stage.add(model)
        applyTransformsRef.current()
        setErrorText('')
        setLoadedAvatarGender(gender)
      },
      undefined,
      () => {
        if (!cancelled) {
          setLoadedAvatarGender(gender)
          setErrorText(`Không thể tải mô hình Avatar (${avatarUrl}).`)
        }
      }
    )

    return () => {
      cancelled = true
    }
  }, [gender])

  // Nạp mẫu quần áo .glb vào garmentPivot
  useEffect(() => {
    const garmentPivot = sceneRefs.current.garmentPivot
    if (!garmentPivot) return

    if (sceneRefs.current.garmentObj) {
      garmentPivot.remove(sceneRefs.current.garmentObj)
      sceneRefs.current.garmentObj = undefined
      sceneRefs.current.garmentRawBox = undefined
    }

    if (!glbUrl) {
      return
    }

    let cancelled = false
    const dracoLoader = new DRACOLoader()
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/')
    const loader = new GLTFLoader()
    loader.setDRACOLoader(dracoLoader)

    loader.load(
      glbUrl,
      (gltf) => {
        if (cancelled) return
        const garment = gltf.scene
        garment.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh
            mesh.castShadow = true
            mesh.receiveShadow = true
          }
        })
        garment.updateMatrixWorld(true)
        const rawBox = new THREE.Box3().setFromObject(garment)

        sceneRefs.current.garmentObj = garment
        sceneRefs.current.garmentRawBox = rawBox
        garmentPivot.add(garment)
        applyTransformsRef.current()
        setErrorText('')
        setLoadedGarmentUrl(glbUrl)
      },
      undefined,
      () => {
        if (!cancelled) {
          setLoadedGarmentUrl(glbUrl)
          setErrorText(`Không thể tải mô hình trang phục (${glbUrl}).`)
        }
      }
    )

    return () => {
      cancelled = true
      dracoLoader.dispose()
    }
  }, [glbUrl])

  const handleResetView = () => {
    const { camera, controls } = sceneRefs.current
    if (!camera || !controls) return
    camera.position.set(0, 1.35, 2.95)
    controls.target.set(0, 0.9, 0)
    controls.update()
  }

  const isLoading = loadingAvatar || loadingGarment

  return (
    <div className={`relative ${viewerHeightClass} w-full overflow-hidden rounded-xl border border-gray-200 bg-[#f5f4f0]`}>
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      <div className="pointer-events-none absolute left-4 top-4 flex flex-wrap items-center gap-2">
        {activeColor && (
          <span className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-medium text-gray-700 shadow-xs backdrop-blur-xs">
            Màu: <strong className="text-[#7f0019]">{activeColor}</strong>
          </span>
        )}
        {!hideSizeBadge && (
          <span className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-medium text-gray-700 shadow-xs backdrop-blur-xs">
            Size gợi ý: <strong className="text-[#7f0019]">{selectedSize}</strong>
          </span>
        )}
      </div>

      <div className="absolute right-4 top-4 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setAutoRotate((r) => !r)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium shadow-xs transition-colors ${
            autoRotate
              ? 'border-[#7f0019] bg-[#7f0019] text-white'
              : 'border-gray-200 bg-white/95 text-gray-700 hover:border-gray-400'
          }`}
        >
          <RefreshCw size={12} className={autoRotate ? 'animate-spin' : ''} style={{ animationDuration: '6s' }} />
          Xoay 360°
        </button>
        <button
          type="button"
          onClick={handleResetView}
          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white/95 px-2.5 py-1.5 text-[11px] font-medium text-gray-700 shadow-xs transition-colors hover:border-gray-400"
        >
          <RotateCcw size={12} /> Góc mặc định
        </button>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] text-gray-500">
        <span>Kéo để xoay 360° · Cuộn để phóng to / thu nhỏ</span>
        <span>{gender === 'female' ? 'Avatar Nữ' : 'Avatar Nam'}</span>
      </div>

      {isLoading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#f5f4f0]/75 backdrop-blur-[1px]">
          <Loader2 size={28} className="animate-spin text-[#7f0019]" />
          <p className="mt-2 text-xs font-medium text-gray-700">Đang dựng mô hình 3D...</p>
        </div>
      )}

      {errorText && !isLoading && (
        <div className="absolute inset-x-6 bottom-12 rounded-lg border border-red-200 bg-red-50/95 px-4 py-2.5 text-center text-xs text-red-700">
          {errorText}
        </div>
      )}
    </div>
  )
}
