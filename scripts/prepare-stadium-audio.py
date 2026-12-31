"""Prepare the four locally supplied stadium recordings (requires FFmpeg)."""
from pathlib import Path
import subprocess, json
# Process only recordings placed in the private project folder by the user.
# Keep both originals and derived files outside the public asset directory.
root=Path(__file__).resolve().parents[1]/'tmp/audio'
out=root/'optimized'
out.mkdir(parents=True, exist_ok=True)

def original(pattern):
    matches = [path for path in root.glob(pattern) if path.is_file()]
    if len(matches) != 1:
        raise SystemExit(f'Expected exactly one user-provided file matching {pattern} in {root}')
    return matches[0]
tracks=[
 ('crowd',original('829453*.wav'),0,59,1.5,-22,64),
 ('drums',original('500250*.wav'),24,45,1.5,-22,64),
 ('goal',original('148153*.mp3'),0,23,0,-18,64),
 ('anthem',original('*Cant del*.mp3'),0,None,0,-19,80),
]
manifest=[]
for name,source,start,length,crossfade,lufs,bitrate in tracks:
    args=['ffmpeg','-hide_banner','-loglevel','error','-y','-ss',str(start),'-i',str(source)]
    if length is not None: args+=['-t',str(length)]
    # Normalize the selected original recording, then wrap its tail into its
    # head. No external samples or additional musical material.
    norm=f'loudnorm=I={lufs}:TP=-2:LRA=11,aresample=44100'
    if crossfade:
        graph=(f'[0:a]atrim=duration={length},asetpts=PTS-STARTPTS,{norm},asplit=3[mid][tail][head];'
               f'[mid]atrim=start={crossfade}:end={length-crossfade},asetpts=PTS-STARTPTS[m];'
               f'[tail]atrim=start={length-crossfade}:end={length},asetpts=PTS-STARTPTS[t];'
               f'[head]atrim=end={crossfade},asetpts=PTS-STARTPTS[h];'
               f'[t][h]acrossfade=d={crossfade}:c1=tri:c2=tri[x];[m][x]concat=n=2:v=0:a=1[a]')
        # -t is output cap, trim is done explicitly above
        args=args[:-2]+['-filter_complex',graph,'-map','[a]']
    else:
        if length is not None: norm=f'atrim=duration={length},'+norm
        norm+=' ,afade=t=in:st=0:d=0.12'.replace(' ','')
        # Goal reaction fades out gently; anthem kept full length.
        if name=='goal': norm+=f',afade=t=out:st={length-1.5}:d=1.5'
        args+=['-af',norm]
    dest=out/(name+'.mp3')
    args+=['-vn','-ar','44100','-ac','2','-codec:a','libmp3lame','-b:a',f'{bitrate}k','-map_metadata','-1',str(dest)]
    subprocess.run(args,check=True)
    info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(dest)]))
    rec={'track':name,'original':source.name,'originalBytes':source.stat().st_size,'optimizedBytes':dest.stat().st_size,'duration':round(float(info['format']['duration']),2),'start':start,'sourceDuration':length,'loopCrossfade':crossfade,'targetLufs':lufs}
    manifest.append(rec)
    print(name, rec['duration'], rec['optimizedBytes'])
(out/'manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
print('Total:',sum(i['originalBytes'] for i in manifest), '->',sum(i['optimizedBytes'] for i in manifest))
