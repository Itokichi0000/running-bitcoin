// What a release build does to the shader texts: remarks and indentation go. A function of its own, because tests/cast.test.mjs has to see the same texts
export const strip = code => code.replace(/\/\*\s*glsl\s*\*\/\s*`([\s\S]*?)`/g, (m, s) => '`' + s.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\n\s+/g, '\n').replace(/\n{2,}/g, '\n') + '`');
