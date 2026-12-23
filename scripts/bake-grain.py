"""Bake desk surface maps offline. Run with moderngl, Pillow and a Material Maker checkout.

python scripts/bake-grain.py /path/to/material-maker
Tested with RodZill4/material-maker 8ab66fa760e241a125cfcacf54a204778d349f51.
"""
import json
import sys
from pathlib import Path

import moderngl
from PIL import Image

nodes = Path(sys.argv[1]) / "addons/material_maker/nodes"


def shader(name):
    node = json.loads((nodes / f"{name}.mmg").read_text())
    return "\n".join(node["shader_model"]["global"])


ctx = moderngl.create_standalone_context(backend="egl")
helpers = (nodes / "glsl_defs.tmpl").read_text().split("vec3 rand3(")[0]
vertex = """#version 330
out vec2 uv;
void main() {
    uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    gl_Position = vec4(uv * 2.0 - 1.0, 0., 1.);
}"""
library = helpers + shader("perlin") + shader("noise_anisotropic") + shader("weave")


def bake(name, size, body, quality=93):
    fragment = "#version 330\n" + library + """
    in vec2 uv;
    out float grain;
    void main() {
    """ + body + "}"
    program = ctx.program(vertex_shader=vertex, fragment_shader=fragment)
    target = ctx.simple_framebuffer(tuple(2 * n for n in size), components=1)
    target.use()
    ctx.vertex_array(program, []).render(vertices=3)
    image = Image.frombytes("L", target.size, target.read(components=1))
    image.resize(size, Image.Resampling.LANCZOS).save(
        Path(__file__).resolve().parents[1] / f"public/desk-{name}.webp", quality=quality
    )


bake("grain", (1024, 512), """
    vec2 p = uv;
    p.y += .035 * (perlin(uv, vec2(3., 6.), 4, .43, .71) - .5);
    float bands = perlin(p, vec2(4., 68.), 3, .45, .33);
    float fibers = anisotropic(p, vec2(10., 500.), .82, .85, 1.);
    float rings = pow(.5 + .5 * cos(350. * p.y + 4. * bands), 4.);
    grain = .87 + .16 * (bands - .5) + .095 * (fibers - .5) - .075 * rings;
""")

bake("weave", (512, 512), """
    float thread = oldweave(uv, vec2(80.), .94);
    float nap = perlin(uv, vec2(205.), 2, .6, .21);
    grain = .53 + .36 * thread + .15 * nap;
""", 84)

bake("plaster", (512, 512), """
    float lime = perlin(uv, vec2(8.), 5, .75, .84);
    float sand = perlin(uv, vec2(137.), 3, .7, .38);
    grain = .86 + .15 * (lime - .5) + .19 * (sand - .5);
""", 86)

bake("brushed", (256, 512), """
    float lines = anisotropic(uv, vec2(5., 512.), .24, .95, 1.);
    float scuff = anisotropic(uv, vec2(22., 256.), .75, .7, 1.);
    grain = .73 + .34 * (lines - .5) + .12 * (scuff - .5);
""")
