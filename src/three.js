// Sweet Home — only the parts of three.js the 3D scene uses. Importing all of three.js (`import * as THREE`) put
// the whole library (about 670 KB) in the card; with these names the bundler leaves the rest out. A three.js class
// newly used in scene.js, fireart.js, heatart.js or sensorart.js (as T.Something) must be added here.
import {
  ACESFilmicToneMapping, AdditiveBlending, AlwaysStencilFunc, BackSide, Box3, BoxGeometry, BufferAttribute,
  BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, CircleGeometry, Clock, Color, ConeGeometry, CylinderGeometry, DataTexture, DirectionalLight,
  DoubleSide, EqualStencilFunc, ExtrudeGeometry, Float32BufferAttribute, FrontSide, Group, HemisphereLight, InstancedMesh, KeepStencilOp, LatheGeometry, Matrix4, OctahedronGeometry,
  FloatType, Line, LineBasicMaterial, LineDashedMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  NearestFilter, PCFSoftShadowMap, Path, PerspectiveCamera, Plane, PlaneGeometry, PointLight, Points, PointsMaterial, RGBAFormat, Raycaster,
  RepeatWrapping, ReplaceStencilOp, RingGeometry, SRGBColorSpace, Scene, ShaderChunk, ShaderMaterial, ShadowMaterial, Shape, ShapeGeometry,
  SphereGeometry, Sprite, SpriteMaterial, TorusGeometry, TubeGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';

// ACES takes the colour out of what is well lit: by day (the scene's exposure says so) some of it is put back; the night stays as it is
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace('color = ACESOutputMat * color;',
  'color = saturate( ACESOutputMat * color ); color = mix( vec3( dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ) ), color, 1.0 + 0.25 * smoothstep( 0.94, 1.04, toneMappingExposure ) );');

export const THREE_LIB = {
  ACESFilmicToneMapping, AdditiveBlending, AlwaysStencilFunc, BackSide, Box3, BoxGeometry, BufferAttribute,
  BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, CircleGeometry, Clock, Color, ConeGeometry, CylinderGeometry, DataTexture, DirectionalLight,
  DoubleSide, EqualStencilFunc, ExtrudeGeometry, Float32BufferAttribute, FrontSide, Group, HemisphereLight, InstancedMesh, KeepStencilOp, LatheGeometry, Matrix4, OctahedronGeometry,
  FloatType, Line, LineBasicMaterial, LineDashedMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  NearestFilter, PCFSoftShadowMap, Path, PerspectiveCamera, Plane, PlaneGeometry, PointLight, Points, PointsMaterial, RGBAFormat, Raycaster,
  RepeatWrapping, ReplaceStencilOp, RingGeometry, SRGBColorSpace, Scene, ShaderMaterial, ShadowMaterial, Shape, ShapeGeometry,
  SphereGeometry, Sprite, SpriteMaterial, TorusGeometry, TubeGeometry, Vector2, Vector3, WebGLRenderer,
};
