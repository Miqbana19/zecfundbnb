from PIL import Image, ImageDraw, ImageFont
import os, subprocess
W,H=1280,720
def font(s):
    for p in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf","/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]:
        if os.path.exists(p): return ImageFont.truetype(p,s)
    return ImageFont.load_default()
slides=[
 ("ZecFundBNB","Fund BNB from shielded ZEC.","BNB Privacy Hackathon - Shielded Labs x NoirWallet"),
 ("The problem","Funding trails are forever.","Exchange -> address -> every trade, linkable."),
 ("Seal the request","Amount + address stay hidden.","Public sees corridor + commitment only."),
 ("Fund privately","Inside the sealed request.","Over-amount and wrong corridor rejected."),
 ("Merchant proof","One-time code, read-only.","Source proven. History stays private."),
 ("Verified 12/12","Real SDK, honest gates.","Demo model - no real ZEC moved."),
]
os.makedirs("video",exist_ok=True); os.makedirs("public",exist_ok=True)
for i,(t,a,b) in enumerate(slides):
    im=Image.new("RGB",(W,H),(10,15,30)); d=ImageDraw.Draw(im)
    d.rectangle([0,0,W,14],fill=(244,183,40))
    d.text((80,180),t,font=font(72),fill=(244,183,40))
    d.text((80,300),a,font=font(40),fill=(232,236,246))
    d.text((80,370),b,font=font(34),fill=(154,167,199))
    d.text((80,640),f"ZecFundBNB  {i+1}/6",font=font(26),fill=(110,124,160))
    im.save(f"video/slide{i}.png")
im=Image.new("RGB",(1024,1024),(10,15,30)); d=ImageDraw.Draw(im)
d.rounded_rectangle([152,220,872,720],50,fill=(18,26,51),outline=(244,183,40),width=14)
d.ellipse([362,320,662,620],outline=(244,183,40),width=16)
d.text((512,470),font=font(150),text="Z",fill=(244,183,40),anchor="mm")
d.text((512,810),font=font(72),text="ZecFundBNB",fill=(232,236,246),anchor="mm")
d.text((512,895),"SHIELDED ZEC -> BNB",font=font(36),fill=(244,183,40),anchor="mm")
im.save("logo.png"); im.save("public/logo.png")
with open("video/list.txt","w") as f:
    for i in range(6): f.write(f"file 'slide{i}.png'\nduration 5.2\n")
    f.write("file 'slide5.png'\n")
subprocess.run(["ffmpeg","-y","-f","concat","-safe","0","-i","video/list.txt","-vf","fps=30,format=yuv420p","-c:v","libx264","video/zecfundbnb-pitch.mp4"],check=True,capture_output=True)
subprocess.run(["cp","video/zecfundbnb-pitch.mp4","public/zecfundbnb-pitch.mp4"],check=True)
subprocess.run(["cp","app/index.html","public/index.html"],check=True)
print("video+logo ok")
