import * as THREE from "three";

const TWO_PI = Math.PI * 2;
const CONTROL_KEYS = new Set([
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space",
  "KeyW", "KeyA", "KeyS", "KeyD", "KeyR", "ShiftLeft", "ShiftRight"
]);

function randomSource(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function noiseTexture(color, seed, repeat = 5) {
  const source = randomSource(seed);
  const textureCanvas = document.createElement("canvas");
  textureCanvas.width = 256;
  textureCanvas.height = 256;
  const context = textureCanvas.getContext("2d");
  const image = context.createImageData(256, 256);
  const base = new THREE.Color(color);
  for (let index = 0; index < image.data.length; index += 4) {
    const grain = 0.72 + source() * 0.52;
    image.data[index] = Math.min(255, base.r * 255 * grain);
    image.data[index + 1] = Math.min(255, base.g * 255 * grain);
    image.data[index + 2] = Math.min(255, base.b * 255 * grain);
    image.data[index + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = 4;
  return texture;
}

function addStars(scene, count, radius, seed = 1) {
  const random = randomSource(seed);
  const positions = new Float32Array(count * 3);
  for (let index = 0; index < count; index++) {
    positions[index * 3] = (random() - 0.5) * radius * 2;
    positions[index * 3 + 1] = (random() - 0.5) * radius;
    positions[index * 3 + 2] = (random() - 0.5) * radius * 2;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color: 0xcbd8eb,
      size: 0.13,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.84
    })
  );
  scene.add(points);
  return points;
}

function createIrregularRock(seed, detail = 2) {
  const random = randomSource(seed);
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const positions = geometry.attributes.position;
  for (let index = 0; index < positions.count; index++) {
    const scale = 0.78 + random() * 0.48;
    positions.setXYZ(
      index,
      positions.getX(index) * scale,
      positions.getY(index) * scale,
      positions.getZ(index) * scale
    );
  }
  geometry.computeVertexNormals();
  return geometry;
}

function makeShip() {
  const ship = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({
    color: 0x626e76,
    metalness: 0.82,
    roughness: 0.28
  });
  const trim = new THREE.MeshStandardMaterial({
    color: 0x202c34,
    metalness: 0.88,
    roughness: 0.34
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x84b9c9,
    metalness: 0.45,
    roughness: 0.14,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1
  });
  const engine = new THREE.MeshStandardMaterial({
    color: 0x66e8ff,
    emissive: 0x168bab,
    emissiveIntensity: 3.2,
    metalness: 0.35,
    roughness: 0.25
  });
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.7, 8), hull);
  body.rotation.x = -Math.PI / 2;
  body.position.z = -0.15;
  body.castShadow = true;
  ship.add(body);

  const underside = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.22, 1.8), trim);
  underside.position.set(0, -0.16, 0.1);
  ship.add(underside);

  const wings = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.12, 0.82), hull);
  wings.position.set(0, -0.02, 0.5);
  ship.add(wings);

  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.39, 20, 14), glass);
  cockpit.scale.set(0.72, 0.72, 1.5);
  cockpit.position.set(0, 0.42, -0.03);
  ship.add(cockpit);

  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.19, 1.1, 10), trim);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(side * 1.15, -0.08, 0.55);
    ship.add(pod);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), engine);
    glow.position.set(side * 1.15, -0.08, 1.08);
    ship.add(glow);
  }
  ship.add(new THREE.PointLight(0x36d7ff, 2.2, 12));
  return ship;
}

function createStarfall({ scene, camera, keys }) {
  scene.background = new THREE.Color(0x060b16);
  scene.fog = new THREE.FogExp2(0x080d1b, 0.003);
  scene.add(new THREE.HemisphereLight(0x8799c0, 0x10121a, 1.4));
  const keyLight = new THREE.DirectionalLight(0xc8d7ff, 2.1);
  keyLight.position.set(-12, 14, 16);
  scene.add(keyLight);

  const stars = addStars(scene, 1800, 220, 22);
  const positions = stars.geometry.attributes.position;
  const backdrop = new THREE.Mesh(
    new THREE.SphereGeometry(8, 48, 32),
    new THREE.MeshStandardMaterial({
      color: 0x4d6680,
      map: noiseTexture("#35485a", 97, 3),
      roughness: 0.9,
      metalness: 0.08
    })
  );
  backdrop.position.set(16, 9, -72);
  scene.add(backdrop);
  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(8.35, 40, 28),
    new THREE.MeshBasicMaterial({
      color: 0x4d8ac2,
      transparent: true,
      opacity: 0.13,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending
    })
  );
  atmosphere.position.copy(backdrop.position);
  scene.add(atmosphere);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(11, 0.12, 6, 100),
    new THREE.MeshStandardMaterial({
      color: 0x9ca9ad,
      metalness: 0.55,
      roughness: 0.68,
      emissive: 0x11151d
    })
  );
  ring.rotation.x = 1.22;
  ring.position.copy(backdrop.position);
  scene.add(ring);

  const ship = makeShip();
  ship.position.set(0, 0, 5);
  scene.add(ship);

  const rockMaterial = new THREE.MeshStandardMaterial({
    color: 0x777875,
    map: noiseTexture("#686a68", 18, 2),
    bumpMap: noiseTexture("#595b59", 71, 2),
    bumpScale: 0.2,
    roughness: 0.96,
    metalness: 0.08
  });
  const asteroids = [];
  for (let index = 0; index < 17; index++) {
    const mesh = new THREE.Mesh(createIrregularRock(400 + index, 2), rockMaterial);
    mesh.scale.setScalar(1.1 + Math.random() * 2.1);
    mesh.position.set((Math.random() - 0.5) * 32, (Math.random() - 0.5) * 18, -18 - Math.random() * 120);
    mesh.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
    mesh.castShadow = true;
    scene.add(mesh);
    asteroids.push({
      mesh,
      speed: 10 + Math.random() * 13,
      radius: mesh.scale.x * 0.65,
      seed: Math.random() * TWO_PI
    });
  }

  const shardMaterial = new THREE.MeshStandardMaterial({
    color: 0x9beaff,
    metalness: 0.72,
    roughness: 0.2,
    emissive: 0x1b8bb1,
    emissiveIntensity: 2.5
  });
  const shards = [];
  for (let index = 0; index < 8; index++) {
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 1), shardMaterial);
    mesh.position.set((Math.random() - 0.5) * 26, (Math.random() - 0.5) * 14, -25 - index * 13);
    scene.add(mesh);
    const light = new THREE.PointLight(0x53dfff, 1.1, 8);
    mesh.add(light);
    shards.push(mesh);
  }

  let collected = 0;
  let hull = 3;
  let elapsed = 0;
  let hitCooldown = 0;
  let finished = false;

  return {
    update(dt) {
      if (finished) return;
      elapsed += dt;
      hitCooldown = Math.max(0, hitCooldown - dt);
      const horizontal = Number(keys.has("ArrowRight") || keys.has("KeyD")) -
        Number(keys.has("ArrowLeft") || keys.has("KeyA"));
      const vertical = Number(keys.has("ArrowUp") || keys.has("KeyW")) -
        Number(keys.has("ArrowDown") || keys.has("KeyS"));
      const boost = keys.has("ShiftLeft") || keys.has("ShiftRight") ? 1.65 : 1;
      ship.position.x = THREE.MathUtils.clamp(ship.position.x + horizontal * 13 * boost * dt, -14, 14);
      ship.position.y = THREE.MathUtils.clamp(ship.position.y + vertical * 10 * boost * dt, -7, 7);
      ship.rotation.z = THREE.MathUtils.damp(ship.rotation.z, -horizontal * 0.24, 5, dt);
      ship.rotation.x = THREE.MathUtils.damp(ship.rotation.x, vertical * 0.12, 4, dt);

      for (const asteroid of asteroids) {
        asteroid.mesh.position.z += asteroid.speed * dt;
        asteroid.mesh.rotation.x += dt * 0.18;
        asteroid.mesh.rotation.y += dt * (0.12 + asteroid.seed * 0.02);
        if (asteroid.mesh.position.z > 15) {
          asteroid.mesh.position.set((Math.random() - 0.5) * 32, (Math.random() - 0.5) * 18, -100 - Math.random() * 55);
        }
        if (hitCooldown === 0 && asteroid.mesh.position.distanceTo(ship.position) < asteroid.radius + 1.1) {
          hull--;
          hitCooldown = 1.2;
          asteroid.mesh.position.z = -110 - Math.random() * 25;
          if (hull <= 0) finished = true;
        }
      }

      for (const shard of shards) {
        shard.position.z += 12 * dt;
        shard.rotation.y += dt * 1.4;
        shard.rotation.x += dt * 0.6;
        if (shard.position.z > 14) {
          shard.position.set((Math.random() - 0.5) * 26, (Math.random() - 0.5) * 14, -100 - Math.random() * 60);
        }
        if (shard.position.distanceTo(ship.position) < 2.3) {
          collected++;
          shard.position.set((Math.random() - 0.5) * 26, (Math.random() - 0.5) * 14, -105 - Math.random() * 55);
          if (collected >= 8) finished = true;
        }
      }

      for (let index = 0; index < positions.count; index++) {
        const nextZ = positions.getZ(index) + 22 * dt;
        positions.setZ(index, nextZ > 45 ? nextZ - 440 : nextZ);
      }
      positions.needsUpdate = true;
      camera.position.set(
        THREE.MathUtils.damp(camera.position.x, ship.position.x * 0.48, 3, dt),
        THREE.MathUtils.damp(camera.position.y, ship.position.y + 6, 3, dt),
        19
      );
      camera.lookAt(ship.position.x * 0.35, ship.position.y * 0.3, -19);
    },
    status() {
      if (collected >= 8) return "Mission complete — all 8 star fragments recovered.";
      if (hull <= 0) return `Ship lost — ${collected} fragments recovered. Relaunch to try again.`;
      if (elapsed >= 90) {
        finished = true;
        return `Flight time expired — ${collected} of 8 fragments recovered. Relaunch to try again.`;
      }
      return `Fragments ${collected}/8  ·  Hull ${hull}/3  ·  ${Math.ceil(90 - elapsed)}s remaining  ·  WASD/arrows move, Shift boost`;
    }
  };
}

function createCar(color = 0x43e8ff) {
  const car = new THREE.Group();
  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.76,
    roughness: 0.25,
    clearcoat: 0.8,
    clearcoatRoughness: 0.18
  });
  const darkMaterial = new THREE.MeshStandardMaterial({
    color: 0x111720,
    metalness: 0.7,
    roughness: 0.34
  });
  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x1a3443,
    metalness: 0.48,
    roughness: 0.12,
    clearcoat: 1
  });
  const shell = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.48, 3.25), bodyMaterial);
  shell.position.y = 0.58;
  shell.castShadow = true;
  car.add(shell);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.18, 1.05), bodyMaterial);
  hood.position.set(0, 0.86, 1.03);
  car.add(hood);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.5, 1.25), glassMaterial);
  cabin.position.set(0, 1.02, -0.3);
  car.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.03, 0.08, 0.85), darkMaterial);
  roof.position.set(0, 1.3, -0.31);
  car.add(roof);

  const wheelGeometry = new THREE.CylinderGeometry(0.38, 0.38, 0.24, 16);
  for (const x of [-0.98, 0.98]) {
    for (const z of [-1, 1]) {
      const wheel = new THREE.Mesh(wheelGeometry, darkMaterial);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.39, z);
      wheel.castShadow = true;
      car.add(wheel);
    }
  }
  const headlightMaterial = new THREE.MeshStandardMaterial({
    color: 0xc9f9ff,
    emissive: 0x69eaff,
    emissiveIntensity: 3
  });
  const rearLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xff526d,
    emissive: 0xbd1831,
    emissiveIntensity: 2.5
  });
  for (const x of [-0.59, 0.59]) {
    const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.11, 0.08), headlightMaterial);
    headlight.position.set(x, 0.7, 1.66);
    car.add(headlight);
    const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.08), rearLightMaterial);
    tailLight.position.set(x, 0.72, -1.66);
    car.add(tailLight);
  }
  const underglow = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.04, 2.55),
    new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.42 })
  );
  underglow.position.y = 0.25;
  car.add(underglow);
  return car;
}

function createOvalTrack(scene) {
  const radiusX = 36;
  const radiusZ = 23;
  const halfWidth = 6.3;
  const segments = 220;
  const vertices = [];
  const indices = [];
  for (let index = 0; index <= segments; index++) {
    const angle = index / segments * TWO_PI;
    const x = radiusX * Math.sin(angle);
    const z = radiusZ * Math.cos(angle);
    const tangent = new THREE.Vector2(radiusX * Math.cos(angle), -radiusZ * Math.sin(angle)).normalize();
    const normal = new THREE.Vector2(tangent.y, -tangent.x);
    vertices.push(x + normal.x * halfWidth, 0, z + normal.y * halfWidth);
    vertices.push(x - normal.x * halfWidth, 0, z - normal.y * halfWidth);
    if (index < segments) {
      const base = index * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const roadGeometry = new THREE.BufferGeometry();
  roadGeometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  roadGeometry.setIndex(indices);
  roadGeometry.computeVertexNormals();
  const asphalt = new THREE.MeshStandardMaterial({
    color: 0x35373c,
    map: noiseTexture("#292b30", 204, 12),
    roughness: 0.88,
    metalness: 0.12,
    side: THREE.DoubleSide
  });
  const road = new THREE.Mesh(roadGeometry, asphalt);
  road.receiveShadow = true;
  scene.add(road);

  for (const offset of [-halfWidth, halfWidth]) {
    const edgePoints = [];
    for (let index = 0; index < segments; index++) {
      const angle = index / segments * TWO_PI;
      const x = radiusX * Math.sin(angle);
      const z = radiusZ * Math.cos(angle);
      const tangent = new THREE.Vector2(radiusX * Math.cos(angle), -radiusZ * Math.sin(angle)).normalize();
      const normal = new THREE.Vector2(tangent.y, -tangent.x);
      edgePoints.push(new THREE.Vector3(x + normal.x * offset, 0.14, z + normal.y * offset));
    }
    const edgeCurve = new THREE.CatmullRomCurve3(edgePoints, true);
    const edge = new THREE.Mesh(
      new THREE.TubeGeometry(edgeCurve, 300, 0.105, 6, true),
      new THREE.MeshStandardMaterial({
        color: offset < 0 ? 0x5beaff : 0xff46b9,
        emissive: offset < 0 ? 0x16a8d1 : 0xb8136e,
        emissiveIntensity: 2.4,
        metalness: 0.25,
        roughness: 0.3
      })
    );
    scene.add(edge);
  }

  const centerMaterial = new THREE.MeshStandardMaterial({
    color: 0xdad7d0,
    emissive: 0x282522,
    roughness: 0.7
  });
  for (let index = 0; index < 54; index++) {
    const angle = index / 54 * TWO_PI;
    const tangent = Math.atan2(radiusX * Math.cos(angle), -radiusZ * Math.sin(angle));
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 1.8), centerMaterial);
    dash.position.set(radiusX * Math.sin(angle), 0.045, radiusZ * Math.cos(angle));
    dash.rotation.y = tangent;
    scene.add(dash);
  }

  const startLine = new THREE.Mesh(
    new THREE.BoxGeometry(halfWidth * 1.8, 0.035, 0.4),
    new THREE.MeshStandardMaterial({ color: 0xe9f7ff, emissive: 0x638795, emissiveIntensity: 0.3 })
  );
  startLine.position.set(0, 0.07, radiusZ);
  scene.add(startLine);
  return { radiusX, radiusZ, halfWidth };
}

function createNeonDrift({ scene, camera, keys }) {
  scene.background = new THREE.Color(0x06070d);
  scene.fog = new THREE.FogExp2(0x080912, 0.008);
  scene.add(new THREE.HemisphereLight(0x7087b9, 0x111018, 1.35));
  const moon = new THREE.DirectionalLight(0x9eb7e8, 2.1);
  moon.position.set(-30, 45, 28);
  scene.add(moon);
  const track = createOvalTrack(scene);
  addStars(scene, 450, 180, 77);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(340, 250),
    new THREE.MeshStandardMaterial({ color: 0x11131b, roughness: 0.97, metalness: 0.08 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.45;
  scene.add(ground);

  const car = createCar(0x55dff2);
  car.position.set(0, 0.08, track.radiusZ);
  car.rotation.y = Math.PI / 2;
  scene.add(car);

  const rivals = [];
  for (let index = 0; index < 3; index++) {
    const rival = createCar([0xe34e79, 0xe7b15b, 0x8495b5][index]);
    const angle = 1.7 + index * 1.9;
    rival.position.set(track.radiusX * Math.sin(angle), 0.08, track.radiusZ * Math.cos(angle));
    rival.rotation.y = Math.atan2(track.radiusX * Math.cos(angle), -track.radiusZ * Math.sin(angle));
    scene.add(rival);
    rivals.push({ mesh: rival, angle, speed: 0.13 + index * 0.018 });
  }

  let speed = 0;
  let elapsed = 0;
  let previousAngle = 0;
  let laps = 0;
  let finished = false;
  let offRoad = false;
  const forward = new THREE.Vector3();
  const desiredCamera = new THREE.Vector3();

  return {
    update(dt) {
      if (finished) return;
      elapsed += dt;
      const throttle = Number(keys.has("ArrowUp") || keys.has("KeyW"));
      const brake = Number(keys.has("ArrowDown") || keys.has("KeyS"));
      const steer = Number(keys.has("ArrowLeft") || keys.has("KeyA")) -
        Number(keys.has("ArrowRight") || keys.has("KeyD"));
      speed += (throttle * 26 - brake * 40 - 1.4) * dt;
      speed = THREE.MathUtils.clamp(speed, 0, 42);
      const normalizedRadius = Math.hypot(
        car.position.x / track.radiusX,
        car.position.z / track.radiusZ
      );
      offRoad = normalizedRadius < 0.79 || normalizedRadius > 1.21;
      if (offRoad) speed = Math.max(0, speed - 16 * dt);

      const steeringPower = Math.min(1, speed / 8);
      car.rotation.y += steer * steeringPower * dt * (0.74 + speed * 0.012);
      forward.set(Math.sin(car.rotation.y), 0, Math.cos(car.rotation.y));
      car.position.addScaledVector(forward, speed * dt);
      car.position.y = 0.08 + Math.sin(elapsed * 12) * Math.min(speed / 900, 0.045);

      const angle = (Math.atan2(
        car.position.x / track.radiusX,
        car.position.z / track.radiusZ
      ) + TWO_PI) % TWO_PI;
      if (previousAngle > 5.3 && angle < 0.85 && speed > 8 && !offRoad) {
        laps++;
        if (laps >= 3) finished = true;
      }
      previousAngle = angle;

      for (const rival of rivals) {
        rival.angle += rival.speed * dt;
        rival.mesh.position.set(
          (track.radiusX + 1.1) * Math.sin(rival.angle),
          0.08,
          (track.radiusZ + 0.8) * Math.cos(rival.angle)
        );
        rival.mesh.rotation.y = Math.atan2(
          track.radiusX * Math.cos(rival.angle),
          -track.radiusZ * Math.sin(rival.angle)
        );
      }

      const behind = forward.clone().multiplyScalar(-13);
      desiredCamera.set(car.position.x + behind.x, 9.5, car.position.z + behind.z);
      camera.position.lerp(desiredCamera, 1 - Math.exp(-3.2 * dt));
      camera.lookAt(car.position.x + forward.x * 8, 0, car.position.z + forward.z * 8);
    },
    status() {
      if (laps >= 3) return `Finish — three laps complete in ${Math.floor(elapsed)} seconds.`;
      if (elapsed >= 120) {
        finished = true;
        return `Race over — ${laps}/3 laps. Relaunch to race again.`;
      }
      return `Lap ${Math.min(laps + 1, 3)}/3  ·  ${Math.round(speed * 7)} km/h  ·  ${offRoad ? "Off track — steer back" : "WASD/arrows drive"}  ·  ${Math.ceil(120 - elapsed)}s`;
    }
  };
}

function terrainHeight(x, z) {
  return Math.sin(x * 0.12) * 0.44 + Math.cos(z * 0.1) * 0.34 + Math.sin((x + z) * 0.055) * 0.72;
}

function createTree(scene, x, z, seed, trunkMaterial) {
  const random = randomSource(seed);
  const tree = new THREE.Group();
  const height = 13 + random() * 11;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.33 + random() * 0.18, 0.65 + random() * 0.25, height * 0.72, 9),
    trunkMaterial
  );
  trunk.position.y = height * 0.36;
  trunk.castShadow = true;
  tree.add(trunk);

  const needleMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color().setHSL(0.29 + random() * 0.035, 0.19 + random() * 0.12, 0.12 + random() * 0.09),
    roughness: 0.96,
    metalness: 0.02
  });
  for (let level = 0; level < 5; level++) {
    const fraction = level / 5;
    const radius = (1 - fraction) * (2.1 + random() * 0.7) + 0.18;
    const bough = new THREE.Mesh(
      new THREE.ConeGeometry(radius, height * (0.3 + random() * 0.08), 9, 2),
      needleMaterial
    );
    bough.position.y = height * (0.29 + fraction * 0.13);
    bough.rotation.y = random() * TWO_PI;
    bough.castShadow = true;
    tree.add(bough);
  }
  tree.position.set(x, terrainHeight(x, z), z);
  tree.scale.setScalar(0.82 + random() * 0.5);
  scene.add(tree);
  return { x, z, radius: 1.15, mesh: tree };
}

function createForestGround(scene) {
  const geometry = new THREE.PlaneGeometry(280, 280, 64, 64);
  const positions = geometry.attributes.position;
  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index);
    const z = -positions.getY(index);
    positions.setZ(index, terrainHeight(x, z));
  }
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: noiseTexture("#626b4b", 249, 18),
    bumpMap: noiseTexture("#626755", 250, 18),
    bumpScale: 0.18,
    roughness: 1,
    metalness: 0
  });
  const ground = new THREE.Mesh(geometry, material);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
}

function createPath(scene) {
  const points = [
    new THREE.Vector3(0, 0, 8),
    new THREE.Vector3(-3, 0, -6),
    new THREE.Vector3(5, 0, -20),
    new THREE.Vector3(2, 0, -34),
    new THREE.Vector3(-8, 0, -49),
    new THREE.Vector3(-5, 0, -68)
  ];
  for (const point of points) point.y = terrainHeight(point.x, point.z) + 0.025;
  const curve = new THREE.CatmullRomCurve3(points);
  const vertices = [];
  const steps = 130;
  for (let index = 0; index <= steps; index++) {
    const t = index / steps;
    const point = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x);
    for (const side of [-1, 1]) {
      const edge = point.clone().addScaledVector(normal, side * 2.4);
      edge.y = terrainHeight(edge.x, edge.z) + 0.035;
      vertices.push(edge.x, edge.y, edge.z);
    }
  }
  const indices = [];
  for (let index = 0; index < steps; index++) {
    const base = index * 2;
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  scene.add(new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: noiseTexture("#75664b", 634, 6),
      roughness: 1,
      side: THREE.DoubleSide
    })
  ));
}

function createWildwood({ scene, camera, keys }) {
  scene.background = new THREE.Color(0x101b20);
  scene.fog = new THREE.FogExp2(0x17211f, 0.009);
  scene.add(new THREE.HemisphereLight(0xa6bac2, 0x29251d, 1.25));
  const moon = new THREE.DirectionalLight(0xc3d0c0, 1.4);
  moon.position.set(-32, 38, 18);
  scene.add(moon);
  const warmRim = new THREE.DirectionalLight(0xd69d67, 0.6);
  warmRim.position.set(18, 6, -34);
  scene.add(warmRim);
  createForestGround(scene);
  createPath(scene);
  const random = randomSource(116);
  const trees = [];
  const trunkMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: noiseTexture("#765b42", 713, 2),
    roughness: 0.94,
    bumpMap: noiseTexture("#382a20", 719, 2),
    bumpScale: 0.12
  });
  for (let index = 0; index < 74; index++) {
    const angle = random() * TWO_PI;
    const distance = 10 + random() * 91;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance - 18;
    if (Math.hypot(x, z - 8) < 9) continue;
    trees.push(createTree(scene, x, z, 700 + index, trunkMaterial));
  }

  const relicMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xcad3aa,
    metalness: 0.45,
    roughness: 0.18,
    transmission: 0.12,
    emissive: 0x607a36,
    emissiveIntensity: 1.5
  });
  const relicPositions = [
    [-1, -22], [15, -37], [-19, -51], [29, -13], [-31, 8], [11, 31]
  ];
  const relics = relicPositions.map(([x, z]) => {
    const relic = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 1), relicMaterial);
    relic.position.set(x, terrainHeight(x, z) + 1.35, z);
    relic.userData.baseY = relic.position.y;
    relic.userData.recovered = false;
    scene.add(relic);
    const light = new THREE.PointLight(0xabc876, 1.3, 12);
    light.position.y = 0.5;
    relic.add(light);
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.85, 0.3, 8),
      new THREE.MeshStandardMaterial({ color: 0x43433b, roughness: 0.85, metalness: 0.2 })
    );
    base.position.set(x, terrainHeight(x, z) + 0.15, z);
    scene.add(base);
    return relic;
  });

  const lantern = new THREE.PointLight(0xffc98d, 2.6, 13, 2);
  lantern.position.set(0.38, -0.3, -0.9);
  camera.add(lantern);
  const lanternMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.025, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0xffd49b, emissive: 0xe28b43, emissiveIntensity: 2 })
  );
  lanternMesh.position.copy(lantern.position);
  camera.add(lanternMesh);
  scene.add(camera);

  const player = { x: 0, z: 8, yaw: 0, walkBob: 0 };
  camera.position.set(player.x, terrainHeight(player.x, player.z) + 1.72, player.z);
  let recovered = 0;
  let elapsed = 0;
  let finished = false;
  let stamina = 100;

  return {
    update(dt) {
      if (finished) return;
      elapsed += dt;
      const forward = Number(keys.has("KeyW") || keys.has("ArrowUp")) -
        Number(keys.has("KeyS") || keys.has("ArrowDown"));
      const sideways = Number(keys.has("KeyD")) - Number(keys.has("KeyA"));
      const turn = Number(keys.has("ArrowRight")) - Number(keys.has("ArrowLeft"));
      const sprinting = (keys.has("ShiftLeft") || keys.has("ShiftRight")) && stamina > 1 && forward > 0;
      const speed = sprinting ? 8.3 : 4.8;
      if (sprinting) stamina = Math.max(0, stamina - 23 * dt);
      else stamina = Math.min(100, stamina + 11 * dt);
      player.yaw += turn * dt * 1.7;
      const forwardX = Math.sin(player.yaw);
      const forwardZ = -Math.cos(player.yaw);
      const sideX = Math.cos(player.yaw);
      const sideZ = Math.sin(player.yaw);
      let nextX = player.x + (forwardX * forward + sideX * sideways) * speed * dt;
      let nextZ = player.z + (forwardZ * forward + sideZ * sideways) * speed * dt;
      for (const tree of trees) {
        const dx = nextX - tree.x;
        const dz = nextZ - tree.z;
        const distance = Math.hypot(dx, dz);
        if (distance < tree.radius) {
          nextX = tree.x + dx / (distance || 1) * tree.radius;
          nextZ = tree.z + dz / (distance || 1) * tree.radius;
        }
      }
      player.x = THREE.MathUtils.clamp(nextX, -122, 122);
      player.z = THREE.MathUtils.clamp(nextZ, -130, 120);
      player.walkBob += dt * (forward || sideways ? 9 : 2);
      camera.position.set(
        player.x,
        terrainHeight(player.x, player.z) + 1.72 + Math.sin(player.walkBob) * 0.025,
        player.z
      );
      camera.lookAt(
        player.x + forwardX * 14,
        camera.position.y + 0.12,
        player.z + forwardZ * 14
      );

      for (const relic of relics) {
        if (relic.userData.recovered) continue;
        relic.rotation.y += dt * 0.36;
        relic.position.y = relic.userData.baseY + Math.sin(elapsed * 1.8 + relic.position.x) * 0.13;
        if (relic.position.distanceTo(camera.position) < 2.25) {
          relic.userData.recovered = true;
          relic.visible = false;
          recovered++;
          if (recovered >= 5) finished = true;
        }
      }
    },
    status() {
      if (recovered >= 5) return "The forest is safe — five ancient relics recovered.";
      if (elapsed >= 150) {
        finished = true;
        return `Nightfall — ${recovered}/5 relics found. Relaunch to explore again.`;
      }
      return `Relics ${recovered}/5  ·  Stamina ${Math.round(stamina)}%  ·  WASD move, arrows look, Shift sprint`;
    }
  };
}

const GAME_CREATORS = Object.freeze({
  "starfall-odyssey": createStarfall,
  "neon-drift": createNeonDrift,
  wildwood: createWildwood
});

export function createFeaturedGame(gameId, container, onStatus) {
  const createGame = GAME_CREATORS[gameId];
  if (!createGame) throw new Error("This featured game is not available.");

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute("aria-label", `${gameId.replace(/-/g, " ")} 3D game scene`);
  renderer.domElement.tabIndex = 0;
  container.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(57, 1, 0.1, 420);
  const keys = new Set();
  const game = createGame({ scene, camera, keys });
  let frame = 0;
  let previousTime = performance.now();
  let lastStatusTime = 0;
  let lastStatus = "";
  let disposed = false;

  function resize() {
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function onKeyDown(event) {
    if (CONTROL_KEYS.has(event.code)) {
      keys.add(event.code);
      event.preventDefault();
    }
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function releaseKeys() {
    keys.clear();
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", releaseKeys);
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  function animate(time) {
    if (disposed) return;
    frame = window.requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0, (time - previousTime) / 1000));
    previousTime = time;
    if (document.hidden) return;
    game.update(dt);
    if (time - lastStatusTime > 250) {
      const nextStatus = game.status();
      if (nextStatus !== lastStatus) {
        onStatus(nextStatus);
        lastStatus = nextStatus;
      }
      lastStatusTime = time;
    }
    renderer.render(scene, camera);
  }
  frame = window.requestAnimationFrame(animate);

  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      window.cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", releaseKeys);
      resizeObserver.disconnect();
      const geometries = new Set();
      const disposedMaterials = new Set();
      const textures = new Set();
      scene.traverse(object => {
        if (object.geometry && !geometries.has(object.geometry)) {
          geometries.add(object.geometry);
          object.geometry.dispose();
        }
        const materialList = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materialList) {
          if (!material || disposedMaterials.has(material)) continue;
          disposedMaterials.add(material);
          for (const value of Object.values(material)) {
            if (value?.isTexture && !textures.has(value)) {
              textures.add(value);
              value.dispose();
            }
          }
          material.dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
