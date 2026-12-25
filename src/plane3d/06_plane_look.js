// ---------------------------------------------------------------------
//  종이 위에서 본 비행기의 겉모습. 스튜디오에서 찍은 모형 사진과 견주어 맞춘 값이다
//  모델과 재질은 비행 페이지와 함께 쓰므로(06_plane.js), 이 페이지에서만 다른 색과 윤기는 여기에 적는다
// ---------------------------------------------------------------------
matWing.color.set('#a3a8ae'); matWing.metalness = .3; matWing.roughness = .42;     // 날개: 은회색 칠. 흰 몸통과 구별된다
matGrey.color.set('#969ba2'); matGrey.metalness = .25; matMetal.color.set('#c3c7cc'); matMetal.roughness = .26;
matBlade.color.set('#7f868f'); matBlade.roughness = .3;                             // 팬: 흡입구 안쪽이 어두워도 날개 하나하나가 보이게
matBody.color.set('#d6d8dc'); matBody.clearcoatRoughness = .05; matWhite.color.set('#d2d3d5');   // 흰 칠을 조금 낮춰야 그 위에 비친 조명이 더 밝게 보인다
matCoral.color.set('#dc4526');
// 윤곽선에 걸친 점에서는 면의 방향이 보는 쪽 너머로 조금 넘어가기도 한다. 그러면 그 점만 검게 나와 윤곽을 따라 점선이 찍히므로, 늘 보는 쪽을 조금은 향하게 한다
{ const K = 'normal_fragment_begin', at = 'vec3 nonPerturbedNormal = normal;'; THREE.ShaderChunk[K] = THREE.ShaderChunk[K].replace(at, `#ifdef STANDARD
  { vec3 toEye = normalize(vViewPosition); float facing = dot(normal, toEye); if (facing < .12) normal = normalize(normal + toEye * (.12 - facing)); }
#endif
${at}`); }
