[Variables]
ColorText=255,255,255,255
ColorMuted=138,138,138,255
ColorDim=58,58,58,255
ColorCard=20,20,20,235
ColorAccent=215,25,33,255
FontDot=Dotfield Dot
FontMono=Space Mono
FontIcon=Segoe MDL2 Assets

[StyleDot]
FontFace=#FontDot#
FontColor=#ColorText#
AntiAlias=1

[StyleText]
FontFace=#FontMono#
FontSize=11
FontColor=#ColorText#
AntiAlias=1

[StyleLabel]
FontFace=#FontMono#
FontSize=7
FontColor=#ColorMuted#
StringCase=Upper
AntiAlias=1

[StyleIcon]
FontFace=#FontIcon#
FontSize=13
FontColor=#ColorMuted#
StringAlign=CenterCenter
W=40
H=40
SolidColor=0,0,0,1
AntiAlias=1
MouseOverAction=[!SetOption #CURRENTSECTION# FontColor "#ColorText#"][!UpdateMeter #CURRENTSECTION#][!Redraw]
MouseLeaveAction=[!SetOption #CURRENTSECTION# FontColor "#ColorMuted#"][!UpdateMeter #CURRENTSECTION#][!Redraw]
