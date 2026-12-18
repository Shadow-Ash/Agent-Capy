$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
public static class CapyPrep {
  static Graphics GraphicsFor(Bitmap bitmap) {
    var g=Graphics.FromImage(bitmap);
    g.CompositingMode=CompositingMode.SourceCopy;
    g.InterpolationMode=InterpolationMode.HighQualityBicubic;
    g.PixelOffsetMode=PixelOffsetMode.HighQuality;
    return g;
  }
  static Rectangle Bounds(Bitmap img, Rectangle cell) {
    int l=cell.Right,t=cell.Bottom,r=cell.Left-1,b=cell.Top-1;
    for(int y=cell.Top;y<cell.Bottom;y++) for(int x=cell.Left;x<cell.Right;x++) {
      if(img.GetPixel(x,y).A<24) continue;
      if(x<l)l=x; if(x>r)r=x; if(y<t)t=y; if(y>b)b=y;
    }
    if(r<l || b<t) throw new Exception("Empty frame: "+cell);
    return Rectangle.FromLTRB(l,t,r+1,b+1);
  }
  static void Save(Bitmap b,string path) {b.Save(path,ImageFormat.Png);}
  public static void Sheet(string src,string dst,int cols) {
    const int cell=96;
    using(var img=new Bitmap(src)) using(var sheet=new Bitmap(cols*cell,4*cell,PixelFormat.Format32bppArgb)) using(var g=GraphicsFor(sheet)) {
      var bounds=new Rectangle[4,cols]; int maxW=0,maxH=0;
      for(int row=0;row<4;row++) for(int c=0;c<cols;c++) {
        int sourceRow=row==1?2:row;
        var box=Rectangle.FromLTRB(c*img.Width/cols,sourceRow*img.Height/4,(c+1)*img.Width/cols,(sourceRow+1)*img.Height/4);
        var crop=Bounds(img,box); bounds[row,c]=crop; maxW=Math.Max(maxW,crop.Width);maxH=Math.Max(maxH,crop.Height);
      }
      double factor=Math.Min(84.0/maxW,84.0/maxH);
      for(int row=0;row<4;row++) for(int c=0;c<cols;c++) {
        Rectangle crop=bounds[row,c]; int w=Math.Max(1,(int)Math.Round(crop.Width*factor)),h=Math.Max(1,(int)Math.Round(crop.Height*factor));
        using(var frame=new Bitmap(crop.Width,crop.Height,PixelFormat.Format32bppArgb)) {
          using(var f=GraphicsFor(frame))f.DrawImage(img,new Rectangle(0,0,crop.Width,crop.Height),crop,GraphicsUnit.Pixel);
          if(row==1)frame.RotateFlip(RotateFlipType.RotateNoneFlipX);
          g.DrawImage(frame,new Rectangle(c*cell+(cell-w)/2,row*cell+90-h,w,h));
        }
      }
      Save(sheet,dst); Console.WriteLine(Path.GetFileName(dst)+" "+sheet.Width+"x"+sheet.Height);
    }
  }
  public static void Tile(string src,string dst,int size) {
    using(var img=new Bitmap(src)) using(var outp=new Bitmap(size,size,PixelFormat.Format32bppArgb)) using(var g=GraphicsFor(outp)) {
      g.DrawImage(img,new Rectangle(0,0,size,size)); Save(outp,dst);
    }
  }
  public static void Item(string src,string dst,int size, bool portrait) {
    using(var img=new Bitmap(src)) using(var outp=new Bitmap(size,size,PixelFormat.Format32bppArgb)) using(var g=GraphicsFor(outp)) {
      var crop=Bounds(img,portrait?new Rectangle(0,0,img.Width/2,img.Height/2):new Rectangle(0,0,img.Width,img.Height));
      double s=Math.Min((size-8.0)/crop.Width,(size-8.0)/crop.Height);
      int w=(int)(crop.Width*s),h=(int)(crop.Height*s);
      g.DrawImage(img,new Rectangle((size-w)/2,(size-h)/2,w,h),crop,GraphicsUnit.Pixel); Save(outp,dst);
    }
  }
}
'@
$dst=Join-Path $PSScriptRoot 'runtime-assets'
New-Item -ItemType Directory -Force $dst | Out-Null
$base=Join-Path $PSScriptRoot 'assets'
[CapyPrep]::Sheet("$base\agentCapy\capy-idle.png","$dst\capy-idle.png",4)
[CapyPrep]::Sheet("$base\agentCapy\capy-walk.png","$dst\capy-walk.png",6)
[CapyPrep]::Sheet("$base\enemies\guard-idle.png","$dst\guard-idle.png",2)
[CapyPrep]::Sheet("$base\enemies\guard-walk.png","$dst\guard-walk.png",4)
[CapyPrep]::Item("$base\agentCapy\capy-reference.png","$dst\capy-portrait.png",320,$true)
[CapyPrep]::Item("$base\missionIntelligence\intel-access-card.png","$dst\intel-access-card.png",128,$false)
[CapyPrep]::Tile("$base\environmentAndMaze\floor-base.png","$dst\floor-base.png",96)
[CapyPrep]::Tile("$base\environmentAndMaze\wall-base.png","$dst\wall-base.png",96)
[CapyPrep]::Tile("$base\environmentAndMaze\elevator-closed.png","$dst\elevator-closed.png",96)
[CapyPrep]::Tile("$base\environmentAndMaze\10. elevator-open.png","$dst\elevator-open.png",96)
Get-ChildItem $dst | Select-Object Name,Length
