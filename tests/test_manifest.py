import tempfile,sys,unittest
from pathlib import Path
from PIL import Image
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from evaluate_faces import measure
class Manifest(unittest.TestCase):
 def test_guards(self):
    with tempfile.TemporaryDirectory() as d:
        path=Path(d)/'pilot.csv'
        rows=['split,role,animal,session,file']
        for s in ['dev','test']:
            for animal,role,day in [('A','gallery',1),('B','gallery',1),('A','known',2),('B','known',2),('C','unknown',2)]:
                name=str(len(rows))+'.png'
                Image.new('RGB',(224,224),(10*len(rows),30,40)).save(path.parent/name)
                rows.append(f'{s},{role},{s}{animal},{day},{name}')
        clean='\n'.join(rows)
        path.write_text(clean)
        self.assertEqual(measure(path)['combined']['test']['known_queries'],2)
        for bad in [clean.replace('devA,2','devA,1'),clean.replace('testA','devA'),clean.replace(',3.png',',1.png')]:
            path.write_text(bad)
            with self.assertRaises(ValueError): measure(path)
if __name__=='__main__':unittest.main()
