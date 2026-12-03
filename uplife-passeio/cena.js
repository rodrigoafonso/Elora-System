import * as THREE from './three.module.min.js'
import { PAREDES, MOVEIS } from './dados.js'
export const W = 9.73, D = W / 1.3105, PE = 2.6
export const X = f => f * W - W / 2, Z = f => f * D - D / 2
export function montar(scene, onTex) {
/* MATERIAIS do modelo (nomes nossos: não é um arquivo Revit; vêm da planta humanizada de divulgação) */
const MAT = {
  parede:   { cor: '#ede6d6', nome: 'Parede pintada', vis: 'Paredes internas e externas, pintura lisa clara', fonte: 'cor estimada' },
  porc:     { cor: '#c9ced6', nome: 'Piso porcelanato claro', vis: 'Placas cinza-claro na sala, cozinha, banhos e varandas (como na planta humanizada)', fonte: 'aparência da planta' },
  madeira:  { cor: '#c8955b', nome: 'Piso amadeirado', vis: 'Réguas cor de madeira na suíte e no dormitório (como na planta humanizada)', fonte: 'aparência da planta' },
  teto:     { cor: '#faf7ff', nome: 'Forro / teto', vis: 'Teto liso branco a 2,60 m (pé-direito estimado)', fonte: 'estimado' },
  vidro:    { cor: '#6fd3e6', nome: 'Guarda-corpo de vidro', vis: 'Vidro transparente nas varandas, 1,10 m de altura', fonte: 'citado na planta; altura estimada' },
  bancada:  { cor: '#4b4f58', nome: 'Bancada de pedra escura', vis: 'Tampo de pedra cinza-escura na cozinha e área de serviço', fonte: 'ilustrativo' },
  sofa:     { cor: '#8c6e9e', nome: 'Estofado (sofá)', vis: 'Tecido cinza-amarronzado do sofá', fonte: 'ilustrativo' },
  cama:     { cor: '#f2c6c6', nome: 'Cama e roupa de cama', vis: 'Colchão com roupa de cama clara', fonte: 'ilustrativo' },
  armario:  { cor: '#5e8c6a', nome: 'Armário (marcenaria)', vis: 'Armários embutidos e guarda-roupas em madeira clara', fonte: 'ilustrativo' },
  movel:    { cor: '#b5651d', nome: 'Móveis de madeira', vis: 'Rack, mesa de jantar, escrivaninha e mesa de centro em madeira', fonte: 'ilustrativo' },
  eletro:   { cor: '#3e7cb1', nome: 'Eletrodomésticos', vis: 'Geladeira inox e máquina de lavar branca', fonte: 'ilustrativo' },
  vaso:     { cor: '#c4683f', nome: 'Vaso (terracota)', vis: 'Vasos de cerâmica terracota na varanda', fonte: 'paisagismo conceitual' },
  planta:   { cor: '#2f9e44', nome: 'Plantas tropicais', vis: 'Costela-de-adão, palmeira ráfis e filodendro', fonte: 'paisagismo conceitual' },
  base:     { cor: '#b9c2ad', nome: 'Base neutra (sem terreno)', vis: 'Plano neutro sob o apartamento; não há terreno nem paisagismo no modelo', fonte: 'apenas referência' },
}
const TIPO = { cama: 'cama', armario: 'armario', sofa: 'sofa', rack: 'movel', bancada: 'bancada', mesa: 'movel', maquina: 'eletro', escrivaninha: 'movel', centro: 'movel', geladeira: 'eletro' }
const ALT = { cama: 0.5, armario: 2.2, sofa: 0.8, rack: 0.5, bancada: 0.9, mesa: 0.76, maquina: 0.85, escrivaninha: 0.75, centro: 0.4, geladeira: 1.8 }
const GUARDA = [[0.692, 0.79, 0.692, 0.995], [0.692, 0.995, 0.928, 0.995], [0.006, 0.515, 0.006, 0.835], [0.006, 0.835, 0.152, 0.835]]

const linhaMat = new THREE.LineBasicMaterial({ color: 0x1b1d24 })
const mats = {}; for (const k in MAT) mats[k] = new THREE.MeshBasicMaterial({ color: MAT[k].cor, transparent: k === 'vidro', opacity: k === 'vidro' ? 0.55 : 1, side: THREE.DoubleSide })
const conta = Object.fromEntries(Object.keys(MAT).map(k => [k, 0]))
function caixa(w, h, d, mat, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d), m = new THREE.Mesh(g, mats[mat]); m.position.set(x, y, z)
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), linhaMat)); scene.add(m); conta[mat]++; return m
}
const tex = new THREE.TextureLoader().load('../uplife-mapa/piso-mapa.png', t => { t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; onTex && onTex() })
const piso = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5 })); piso.rotation.x = -Math.PI / 2; piso.position.y = 0.002; scene.add(piso)
conta.porc = 1; conta.madeira = 1
const base = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), mats.base); base.rotation.x = -Math.PI / 2; base.position.y = -0.01; scene.add(base); conta.base = 1
for (const [x0, y0, x1, y1] of PAREDES) caixa(Math.max((x1 - x0) * W, .02), PE, Math.max((y1 - y0) * D, .02), 'parede', X((x0 + x1) / 2), PE / 2, Z((y0 + y1) / 2))
const moveis = new THREE.Group(); scene.add(moveis)
for (const [t, x0, y0, x1, y1] of MOVEIS) { const h = ALT[t]; moveis.add(caixa((x1 - x0) * W, h, (y1 - y0) * D, TIPO[t], X((x0 + x1) / 2), h / 2, Z((y0 + y1) / 2))) }
for (const [a, b, c, d] of GUARDA) { const w = Math.max(Math.abs(c - a) * W, .03), dd = Math.max(Math.abs(d - b) * D, .03); caixa(w, 1.1, dd, 'vidro', X((a + c) / 2), 0.55, Z((b + d) / 2)) }
const gT = new THREE.PlaneGeometry(W, D); { const uv = gT.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)) }
const teto = new THREE.Mesh(gT, new THREE.MeshBasicMaterial({ color: MAT.teto.cor, alphaMap: null, map: tex, alphaTest: .5 }))
teto.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = vec3(0.98,0.97,1.0);') }
teto.rotation.x = Math.PI / 2; teto.position.y = PE; teto.visible = false; scene.add(teto); conta.teto = 1
  /* paisagismo escolhido: Tropical (conceitual). Vasos nos cantos da varanda gourmet, fora do caminho da câmera */
  const PLANTAS = [[6.98, 7.12, 0.9], [8.72, 7.1, 1.2], [8.75, 6.25, 0.8], [6.98, 6.35, 0.7]]
  for (const [x, z, h] of PLANTAS) {
    const px = x - W / 2, pz = z - D / 2
    const gv = new THREE.CylinderGeometry(0.22, 0.17, 0.45, 12), v = new THREE.Mesh(gv, mats.vaso); v.position.set(px, 0.225, pz); v.add(new THREE.LineSegments(new THREE.EdgesGeometry(gv, 30), linhaMat)); scene.add(v); conta.vaso++
    const gp = new THREE.IcosahedronGeometry(0.38, 0), pl = new THREE.Mesh(gp, mats.planta); pl.scale.set(1, h / 0.76, 1); pl.position.set(px, 0.45 + h / 2, pz); pl.add(new THREE.LineSegments(new THREE.EdgesGeometry(gp), linhaMat)); scene.add(pl); conta.planta++
  }
  return { MAT, conta, teto, moveis }
}
