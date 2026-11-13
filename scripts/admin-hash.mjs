import { randomBytes, scryptSync } from 'node:crypto';
import { stdin as input, stdout as output } from 'node:process';
if(!input.isTTY){console.error('Jalankan perintah ini di terminal interaktif.');process.exit(1)}
output.write('Masukkan password admin: ');
input.setRawMode(true);input.resume();input.setEncoding('utf8');
const password=await new Promise(resolve=>{let value='';input.on('data',function onData(chunk){for(const ch of chunk){if(ch==='\u0003'){input.setRawMode(false);input.pause();process.exit(1)}if(ch==='\r'||ch==='\n'){input.off('data',onData);input.setRawMode(false);input.pause();output.write('\n');resolve(value);return}if(ch==='\u007f'||ch==='\b')value=value.slice(0,-1);else if(ch>=' ')value+=ch}})});
if(password.length<8){console.error('Password minimal 8 karakter.');process.exit(1)}
const salt=randomBytes(16).toString('hex');
console.log('\nIsi ADMIN_PASSWORD_HASH sebagai secret di Netlify:');
console.log('scrypt:'+salt+':'+scryptSync(password,salt,64).toString('hex'));
