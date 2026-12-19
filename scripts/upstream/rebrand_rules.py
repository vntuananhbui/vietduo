import re,sys
RULES=[
 (r'"maus"',r'"vietduo"'),(r"'maus'",r"'vietduo'"),
 (r'control-omb-ui',r'control-vd-ui'),(r'control-omb',r'control-vietduo'),
 (r'milind-soni/(OpenMausBot|openmausbot)',r'vntuananhbui/vietduo'),(r'milind-soni',r'vntuananhbui'),
 (r'(?:open)?mausbot\.(com|si)',r'vietduo.vn'),(r'openmausbot\.com',r'vietduo.vn'),
 (r'OPENMAUSBOT_',r'VIETDUO_'),(r'\bOMB_',r'VIETDUO_'),
 (r'\bomb-(?=[a-z0-9])',r'vd-'),(r'box_vd_',r'box_vd_'),(r'box_omb_',r'box_vd_'),(r'\bomb_',r'vd_'),(r'X-Omb-',r'X-Vd-'),(r'-omb-',r'-vd-'),(r'\.omb-',r'.vd-'),
 (r'OpenMausBot',r'VietDuo'),(r'openmausbot',r'vietduo'),(r'OPENMAUSBOT',r'VIETDUO'),
 (r'MausBot',r'VietDuo'),(r'mausbot',r'vietduo'),(r'MAUSBOT',r'VIETDUO'),
 (r'OpenMaus',r'VietDuo'),(r'openmaus',r'vietduo'),
 (r'Mauses',r'Duoes'),(r'Maus',r'Duo'),(r'maus',r'duo'),(r'MAUS',r'DUO'),
 (r'\bOMB\b',r'VietDuo'),(r'\bomb\b',r'vietduo'),
]
R=[(re.compile(a),b) for a,b in RULES]
def rb(s):
  for a,b in R: s=a.sub(b,s)
  return s
if __name__=='__main__':
  sys.stdout.write(rb(sys.stdin.read()))
