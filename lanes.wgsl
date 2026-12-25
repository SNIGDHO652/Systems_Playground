@group(0) @binding(0) var<storage, read_write> a: array<u32>;
@compute @workgroup_size(32)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  let x = a[32];
  let y = a[33];
  a[i] = select((i * (x+y)) % 32u, (i*x + y) / 8u, a[34] == 44u);
}
