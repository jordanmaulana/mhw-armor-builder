from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from api.v1.serializers import WildsDecorationSerializer
from wilds.models import Decoration


class WildsDecorationAPI(APIView):
    # public catalog: no authentication at all, so a stale token can't 401 the armor builder
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(
            WildsDecorationSerializer(
                Decoration.objects.prefetch_related("decoration_skills"), many=True
            ).data
        )
